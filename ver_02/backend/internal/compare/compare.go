package compare

import (
	"math"
)

// DiffResult holds comparison between TLS and plaintext bytes
type DiffResult struct {
	TLSSize      int             `json:"tls_size"`
	PlainSize    int             `json:"plain_size"`
	ByteDiffs    int             `json:"byte_diffs"`
	TotalBytes   int             `json:"total_bytes"`
	DiffPercent  float64         `json:"diff_percent"`
	EntropyTLS   float64         `json:"entropy_tls"`
	EntropyPlain float64         `json:"entropy_plain"`
	EntropyDelta float64         `json:"entropy_delta"`
	Identical    bool            `json:"identical"`
	Regions      []DiffRegion    `json:"regions"`
	ByteMap      []ByteDiff      `json:"byte_map"` // first 256 bytes for heatmap
}

type DiffRegion struct {
	Start  int    `json:"start"`
	End    int    `json:"end"`
	Type   string `json:"type"` // "match" | "differ" | "tls_only" | "plain_only"
}

type ByteDiff struct {
	Index     int    `json:"index"`
	TLS       *byte  `json:"tls"`
	Plain     *byte  `json:"plain"`
	Different bool   `json:"different"`
}

// Compare performs byte-level analysis of TLS vs plaintext
func Compare(tlsData, plainData []byte) *DiffResult {
	r := &DiffResult{
		TLSSize:      len(tlsData),
		PlainSize:    len(plainData),
		EntropyTLS:   shannonEntropy(tlsData),
		EntropyPlain: shannonEntropy(plainData),
	}
	r.EntropyDelta = math.Abs(r.EntropyTLS - r.EntropyPlain)

	maxLen := len(tlsData)
	if len(plainData) > maxLen {
		maxLen = len(plainData)
	}
	r.TotalBytes = maxLen

	diffs := 0
	mapLen := 256
	if maxLen < mapLen {
		mapLen = maxLen
	}
	r.ByteMap = make([]ByteDiff, mapLen)

	for i := 0; i < mapLen; i++ {
		bd := ByteDiff{Index: i}
		if i < len(tlsData) {
			b := tlsData[i]
			bd.TLS = &b
		}
		if i < len(plainData) {
			b := plainData[i]
			bd.Plain = &b
		}
		if bd.TLS != nil && bd.Plain != nil {
			bd.Different = *bd.TLS != *bd.Plain
			if bd.Different {
				diffs++
			}
		} else if bd.TLS != nil || bd.Plain != nil {
			bd.Different = true
			diffs++
		}
		r.ByteMap[i] = bd
	}

	// count full range diffs
	for i := 0; i < maxLen; i++ {
		var tb, pb byte
		hasTLS := i < len(tlsData)
		hasPlain := i < len(plainData)
		if hasTLS {
			tb = tlsData[i]
		}
		if hasPlain {
			pb = plainData[i]
		}
		if !hasTLS || !hasPlain || tb != pb {
			r.ByteDiffs++
		}
	}

	if r.TotalBytes > 0 {
		r.DiffPercent = float64(r.ByteDiffs) / float64(r.TotalBytes) * 100
	}
	r.Identical = r.ByteDiffs == 0

	// Build regions
	r.Regions = buildRegions(tlsData, plainData)

	return r
}

func buildRegions(a, b []byte) []DiffRegion {
	maxLen := len(a)
	if len(b) > maxLen {
		maxLen = len(b)
	}
	if maxLen == 0 {
		return nil
	}

	var regions []DiffRegion
	var cur *DiffRegion

	classify := func(i int) string {
		hasTLS := i < len(a)
		hasPlain := i < len(b)
		if hasTLS && !hasPlain {
			return "tls_only"
		}
		if !hasTLS && hasPlain {
			return "plain_only"
		}
		if a[i] == b[i] {
			return "match"
		}
		return "differ"
	}

	for i := 0; i < maxLen; i++ {
		t := classify(i)
		if cur == nil || cur.Type != t {
			if cur != nil {
				cur.End = i - 1
				regions = append(regions, *cur)
			}
			cur = &DiffRegion{Start: i, Type: t}
		}
	}
	if cur != nil {
		cur.End = maxLen - 1
		regions = append(regions, *cur)
	}
	return regions
}

// shannonEntropy calculates Shannon entropy in bits per byte (0-8)
func shannonEntropy(data []byte) float64 {
	if len(data) == 0 {
		return 0
	}
	freq := [256]int{}
	for _, b := range data {
		freq[b]++
	}
	n := float64(len(data))
	h := 0.0
	for _, f := range freq {
		if f > 0 {
			p := float64(f) / n
			h -= p * math.Log2(p)
		}
	}
	return h
}
