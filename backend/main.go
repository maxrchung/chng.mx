package main

import (
	"crypto/rand"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"
)

const (
	idAlphabet = "0123456789abcdefghijklmnopqrstuvwxyz"
	idLength   = 6
	maxBodyLen = 4096
	maxURLLen  = 2048
)

var (
	prod  bool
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
		return "", "Enter a link."
	}

	if len(trimmed) > maxURLLen {
		return "", "Enter a link under 2048 characters."
	}

	u, err := url.Parse(trimmed)
	if err != nil {
		return "", "Enter a valid link."
	}

	if u.Scheme != "http" && u.Scheme != "https" {
		return "", "Enter an http or https link."
	}

	host := strings.ToLower(u.Hostname())
	if !strings.Contains(host, ".") || strings.HasPrefix(host, ".") || strings.HasSuffix(host, ".") || strings.Contains(host, "..") {
		return "", "Enter a valid link."
	}

	if host == "chng.mx" || strings.HasSuffix(host, ".chng.mx") {
		return "", "Enter a link outside of chng.mx."
	}

	return u.String(), ""
}

func handleShorten(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, maxBodyLen)

	var req shortenRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeJSON(w, http.StatusRequestEntityTooLarge, errorResponse{Error: "Request too large."})
			return
		}
		writeJSON(w, http.StatusBadRequest, errorResponse{Error: "Invalid JSON."})
		return
	}

	cleanURL, errMsg := validateURL(req.URL)
	if errMsg != "" {
		writeJSON(w, http.StatusBadRequest, errorResponse{Error: errMsg})
		return
	}

	mu.Lock()
	id, exists := ids[cleanURL]
	if !exists {
		id = generateID()
		for _, taken := links[id]; taken; _, taken = links[id] {
			id = generateID()
		}
		links[id] = cleanURL
		ids[cleanURL] = id
	}
	mu.Unlock()

	status := http.StatusCreated
	if exists {
		status = http.StatusOK
	}

	scheme := "http"
	if prod {
		scheme = "https"
	}

	writeJSON(w, status, shortenResponse{
		ID:  id,
		URL: scheme + "://" + r.Host + "/" + id,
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

func withCORS(next http.Handler) http.Handler {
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
	prod = os.Getenv("ENV") == "production"

	mux := http.NewServeMux()
	mux.HandleFunc("POST /shorten", handleShorten)
	mux.HandleFunc("/{id}", handleRedirect)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	server := &http.Server{
		Addr:              ":" + port,
		Handler:           withCORS(mux),
		ReadHeaderTimeout: 5 * time.Second,
		ReadTimeout:       10 * time.Second,
		WriteTimeout:      10 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	log.Println("Listening on http://localhost:" + port)
	log.Fatal(server.ListenAndServe())
}
