package main

import (
	"context"
	"crypto/rand"
	"encoding/json"
	"errors"
	"io/fs"
	"log"
	"net/http"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/time/rate"
)

const (
	idAlphabet   = "0123456789abcdefghijklmnopqrstuvwxyz"
	idLength     = 6
	maxBodyLen   = 4096
	maxURLLen    = 2048
	maxIDRetries = 5
)

var (
	prod    bool
	db      *pgxpool.Pool
	limiter = rate.NewLimiter(1, 5)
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

	u.Host = strings.ToLower(u.Host)
	return u.String(), ""
}

func handleShorten(w http.ResponseWriter, r *http.Request) {
	if !limiter.Allow() {
		writeJSON(w, http.StatusTooManyRequests, errorResponse{Error: "Wait a moment and try again."})
		return
	}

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

	url, err := validateURL(req.URL)
	if err != "" {
		writeJSON(w, http.StatusBadRequest, errorResponse{Error: err})
		return
	}

	var (
		id     string
		exists bool
	)

	for range maxIDRetries {
		candidate := generateID()
		err := db.QueryRow(
			r.Context(),
			`INSERT INTO links (id, url) VALUES ($1, $2) ON CONFLICT DO NOTHING RETURNING id`,
			candidate,
			url,
		).Scan(&id)

		if err == nil {
			break
		}

		if errors.Is(err, pgx.ErrNoRows) {
			err = db.QueryRow(r.Context(), `SELECT id FROM links WHERE url = $1`, url).Scan(&id)
			if err == nil {
				exists = true
				break
			}
			if errors.Is(err, pgx.ErrNoRows) {
				continue
			}
			log.Printf("shorten lookup error: %v", err)
			writeJSON(w, http.StatusInternalServerError, errorResponse{Error: "Wait a moment and try again."})
			return
		}

		log.Printf("shorten insert error: %v", err)
		writeJSON(w, http.StatusInternalServerError, errorResponse{Error: "Wait a moment and try again."})
		return
	}

	if id == "" {
		log.Printf("shorten failed: exhausted %d ID retries", maxIDRetries)
		writeJSON(w, http.StatusInternalServerError, errorResponse{Error: "Wait a moment and try again."})
		return
	}

	status := http.StatusCreated
	if exists {
		status = http.StatusOK
	}

	shortURL := "http://" + r.Host + "/" + id
	if prod {
		shortURL = "https://chng.mx/" + id
	}

	writeJSON(w, status, shortenResponse{
		ID:  id,
		URL: shortURL,
	})
}

func handleRedirect(w http.ResponseWriter, r *http.Request) {
	id := strings.ToLower(r.PathValue("id"))

	var target string
	err := db.QueryRow(r.Context(), `SELECT url FROM links WHERE id = $1`, id).Scan(&target)
	if errors.Is(err, pgx.ErrNoRows) {
		http.NotFound(w, r)
		return
	}
	if err != nil {
		log.Printf("redirect lookup error: %v", err)
		http.Error(w, "Internal Server Error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Cache-Control", "public, max-age=3600")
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

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		if prod {
			log.Fatal("DATABASE_URL must be set in production")
		}
		dbURL = "postgres://chngmx:dev@localhost:5432/chngmx?sslmode=disable"
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatalf("unable to create connection pool: %v", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("unable to ping database: %v", err)
	}

	if _, err := pool.Exec(ctx, `
		CREATE TABLE IF NOT EXISTS links (
			id         TEXT PRIMARY KEY,
			url        TEXT NOT NULL UNIQUE,
			created_at TIMESTAMPTZ NOT NULL DEFAULT now()
		)
	`); err != nil {
		log.Fatalf("unable to initialize schema: %v", err)
	}

	db = pool
	port := "8080"

	staticFS := os.DirFS("static")
	fileServer := http.FileServerFS(staticFS)

	mux := http.NewServeMux()
	mux.HandleFunc("POST /shorten", handleShorten)
	mux.HandleFunc("GET /{$}", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "public, max-age=3600")
		fileServer.ServeHTTP(w, r)
	})
	mux.HandleFunc("GET /{id}", func(w http.ResponseWriter, r *http.Request) {
		id := r.PathValue("id")
		if info, err := fs.Stat(staticFS, id); err == nil && !info.IsDir() {
			w.Header().Set("Cache-Control", "public, max-age=3600")
			fileServer.ServeHTTP(w, r)
			return
		}
		handleRedirect(w, r)
	})
	mux.Handle("GET /", fileServer)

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
