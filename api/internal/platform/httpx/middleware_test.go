package httpx

import (
	"net/http/httptest"
	"testing"
)

// The limits per address are only useful when callers cannot choose their address.
func TestClientIP(t *testing.T) {
	tests := map[string]struct {
		lines []string
		hops  int
		want  string
	}{
		"no proxy header":                {nil, 1, "192.0.2.1"},
		"one proxy":                      {[]string{"203.0.113.7"}, 1, "203.0.113.7"},
		"faked entry is ignored":         {[]string{"1.1.1.1, 203.0.113.7"}, 1, "203.0.113.7"},
		"faked line is ignored":          {[]string{"1.1.1.1", "203.0.113.7"}, 1, "203.0.113.7"},
		"two proxies":                    {[]string{"203.0.113.7, 10.0.0.1"}, 2, "203.0.113.7"},
		"fewer entries than proxies":     {[]string{"203.0.113.7"}, 3, "203.0.113.7"},
		"without a proxy nobody can lie": {[]string{"1.1.1.1"}, 0, "192.0.2.1"},
		"empty header":                   {[]string{" , "}, 1, "192.0.2.1"},
	}
	for name, tc := range tests {
		t.Run(name, func(t *testing.T) {
			r := httptest.NewRequest("GET", "/", nil) // comes from 192.0.2.1
			for _, line := range tc.lines {
				r.Header.Add("X-Forwarded-For", line)
			}
			if got := clientIP(r, tc.hops); got != tc.want {
				t.Errorf("clientIP = %q, want %q", got, tc.want)
			}
		})
	}
}
