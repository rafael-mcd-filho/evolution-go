package config

import (
	"database/sql"
	"slices"
	"testing"
)

// Guard for the lib/pq registration: build and vet pass without it,
// while sql.Open("postgres", ...) would fail at runtime.
func TestPostgresDriverRegistered(t *testing.T) {
	if !slices.Contains(sql.Drivers(), "postgres") {
		t.Fatalf("driver \"postgres\" not registered; sql.Drivers() = %v", sql.Drivers())
	}
}
