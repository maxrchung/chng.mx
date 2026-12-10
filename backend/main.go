package main

import (
	"crypto/rand"
	"encoding/json"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
)

const idAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
const idLength = 6

var (
	mu    sync.RWMutex
	links = map[string]string{}
	ids   = map[string]string{}
)

type shortenRequest struct {
	URL string `json:"url"`
}

type shortenResponse struct {
	ID  string `json:"id"`
	URL string `json:"url"`
}

type errorResponse struct {
	Error string `json:"error"`
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("writeJSON encode error: %v", err)
	}
}

func generateID() string {
	b := make([]byte, idLength)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	for i := range b {
		b[i] = idAlphabet[int(b[i])%len(idAlphabet)]
	}
	return string(b)
}

func validateURL(raw string) (string, string) {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return "", "Enter link."
	}

	u, err := url.Parse(trimmed)
	if err != nil {
		return "", "Enter a valid link."
	}

	if u.Scheme != "http" && u.Scheme != "https" {
		return "", "Use an http or https link."
	}

	host := strings.ToLower(u.Hostname())
	if !strings.Contains(host, ".") || strings.HasPrefix(host, ".") || strings.HasSuffix(host, ".") || strings.Contains(host, "..") {
		return "", "Enter a valid link."
	}

	if host == "chng.mx" || strings.HasSuffix(host, ".chng.mx") {
		return "", "Already a chng.mx link."
	}

	return u.String(), ""
}

func handleShorten(w http.ResponseWriter, r *http.Request) {
	var req shortenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, errorResponse{Error: "Invalid JSON."})
		return
	}

	url, err := validateURL(req.URL)
	if err != "" {
		writeJSON(w, http.StatusBadRequest, errorResponse{Error: err})
		return
	}

	mu.Lock()
	id, exists := ids[url]
	if !exists {
		id = generateID()
		for _, taken := links[id]; taken; _, taken = links[id] {
			id = generateID()
		}
		links[id] = url
		ids[url] = id
	}
	mu.Unlock()

	status := http.StatusCreated
	if exists {
		status = http.StatusOK
	}

	writeJSON(w, status, shortenResponse{
		ID:  id,
		URL: "http://" + r.Host + "/" + id,
	})
}

func handleRedirect(w http.ResponseWriter, r *http.Request) {
	id := strings.ToLower(r.PathValue("id"))

	mu.RLock()
	target, ok := links[id]
	mu.RUnlock()

	if !ok {
		http.NotFound(w, r)
		return
	}

	http.Redirect(w, r, target, http.StatusPermanentRedirect)
}

func withCORS(next http.Handler, prod bool) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/shorten" {
			origin := r.Header.Get("Origin")
			if !prod {
				w.Header().Set("Access-Control-Allow-Origin", "*")
			} else if origin == "https://chng.mx" || origin == "https://www.chng.mx" {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Vary", "Origin")
			}
			w.Header().Set("Access-Control-Allow-Methods", "POST, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

			if r.Method == http.MethodOptions {
				w.WriteHeader(http.StatusNoContent)
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

func main() {
	prod := os.Getenv("ENV") == "production"

	mux := http.NewServeMux()
	mux.HandleFunc("POST /shorten", handleShorten)
	mux.HandleFunc("/{id}", handleRedirect)

	log.Println("Listening on http://localhost:8080")
	log.Fatal(http.ListenAndServe(":8080", withCORS(mux, prod)))
}
