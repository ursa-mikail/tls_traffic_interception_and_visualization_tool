CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE TABLE IF NOT EXISTS flows (
    id               UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    flow_id          TEXT NOT NULL UNIQUE,
    method           TEXT NOT NULL DEFAULT 'GET',
    url              TEXT NOT NULL DEFAULT '',
    host             TEXT NOT NULL DEFAULT '',
    path             TEXT NOT NULL DEFAULT '/',
    status_code      INTEGER NOT NULL DEFAULT 200,
    channel          TEXT NOT NULL CHECK (channel IN ('tls','plaintext','both')),
    tls_bytes        BYTEA,
    plain_bytes      BYTEA,
    tls_size         INTEGER NOT NULL DEFAULT 0,
    plain_size       INTEGER NOT NULL DEFAULT 0,
    duration_ms      FLOAT NOT NULL DEFAULT 0,
    entropy_tls      FLOAT NOT NULL DEFAULT 0,
    entropy_plain    FLOAT NOT NULL DEFAULT 0,
    diff_ratio       FLOAT NOT NULL DEFAULT 0,
    tls_version      TEXT,
    cipher_suite     TEXT,
    cert_subject     TEXT,
    request_headers  JSONB NOT NULL DEFAULT '{}',
    response_headers JSONB NOT NULL DEFAULT '{}',
    tags             TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS certificates (
    id           UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    host         TEXT NOT NULL DEFAULT '',
    issuer       TEXT NOT NULL DEFAULT '',
    subject      TEXT NOT NULL DEFAULT '',
    not_before   TIMESTAMPTZ,
    not_after    TIMESTAMPTZ,
    fingerprint  TEXT NOT NULL DEFAULT '',
    tls_version  TEXT NOT NULL DEFAULT 'TLSv1.3',
    cipher_suite TEXT NOT NULL DEFAULT 'TLS_AES_256_GCM_SHA384',
    raw_pem      TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS comparisons (
    id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    flow_id       UUID REFERENCES flows(id) ON DELETE CASCADE,
    byte_diffs    INTEGER NOT NULL DEFAULT 0,
    total_bytes   INTEGER NOT NULL DEFAULT 0,
    diff_percent  FLOAT NOT NULL DEFAULT 0,
    entropy_delta FLOAT NOT NULL DEFAULT 0,
    identical     BOOLEAN NOT NULL DEFAULT FALSE,
    diff_summary  JSONB NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS flows_created_at_idx  ON flows(created_at DESC);
CREATE INDEX IF NOT EXISTS flows_host_idx        ON flows(host);
CREATE INDEX IF NOT EXISTS flows_channel_idx     ON flows(channel);
CREATE INDEX IF NOT EXISTS flows_url_trgm        ON flows USING GIN (url gin_trgm_ops);
CREATE INDEX IF NOT EXISTS flows_host_trgm       ON flows USING GIN (host gin_trgm_ops);
CREATE INDEX IF NOT EXISTS certs_host_idx        ON certificates(host);
CREATE INDEX IF NOT EXISTS comparisons_flow_idx  ON comparisons(flow_id);

-- ── Seed flows ──────────────────────────────────────────────────────────────
INSERT INTO flows (flow_id,method,url,host,path,status_code,channel,tls_size,plain_size,duration_ms,entropy_tls,entropy_plain,diff_ratio,tls_version,cipher_suite,cert_subject)
VALUES
  ('flow-demo-001','GET', 'https://api.example.com/users',       'api.example.com','/users',       200,'both',     1024,987,  12.3, 7.92,4.21,0.037,'TLSv1.3','TLS_AES_256_GCM_SHA384','CN=api.example.com'),
  ('flow-demo-002','POST','https://api.example.com/login',       'api.example.com','/login',       200,'both',     2048,1987, 18.7, 7.98,5.12,0.028,'TLSv1.3','TLS_AES_256_GCM_SHA384','CN=api.example.com'),
  ('flow-demo-003','GET', 'https://cdn.example.com/assets/app.js','cdn.example.com','/assets/app.js',200,'tls',   51200,0,    8.1,  7.85,0.00,1.000,'TLSv1.3','TLS_AES_128_GCM_SHA256','CN=cdn.example.com'),
  ('flow-demo-004','GET', 'http://internal.svc/health',          'internal.svc',   '/health',      200,'plaintext',0,128,    2.1,  0.00,3.10,0.000,NULL,NULL,NULL),
  ('flow-demo-005','PUT', 'https://api.example.com/data',        'api.example.com','/data',        201,'both',     4096,4010, 22.4, 7.99,5.87,0.021,'TLSv1.3','TLS_AES_256_GCM_SHA384','CN=api.example.com'),
  ('flow-demo-006','GET', 'https://api.example.com/metrics',     'api.example.com','/metrics',     200,'both',     768, 701,  9.8,  7.91,4.55,0.019,'TLSv1.3','TLS_AES_256_GCM_SHA384','CN=api.example.com'),
  ('flow-demo-007','DELETE','https://api.example.com/session',   'api.example.com','/session',     204,'tls',      256,0,     6.2,  7.88,0.00,1.000,'TLSv1.3','TLS_AES_256_GCM_SHA384','CN=api.example.com'),
  ('flow-demo-008','GET', 'http://internal.svc/ready',           'internal.svc',   '/ready',       200,'plaintext',0,64,     1.4,  0.00,2.80,0.000,NULL,NULL,NULL)
ON CONFLICT (flow_id) DO NOTHING;

-- ── Seed certificates ───────────────────────────────────────────────────────
INSERT INTO certificates (host,issuer,subject,not_before,not_after,fingerprint,tls_version,cipher_suite,raw_pem)
VALUES
  ('api.example.com',
   'CN=TLSVision CA, O=TLSVision',
   'CN=api.example.com',
   NOW() - INTERVAL '30 days',
   NOW() + INTERVAL '335 days',
   'SHA256:4A:B2:C3:D4:E5:F6:A7:B8:C9:D0:E1:F2:A3:B4:C5:D6',
   'TLSv1.3','TLS_AES_256_GCM_SHA384',
   '-----BEGIN CERTIFICATE-----
MIIBpDCCAQugAwIBAgIUDemo001wCgYIKoZIzj0EAwIwLDEVMBMGA1UEAxMMVExT
VmlzaW9uIENBMRMwEQYDVQQKEwpUTFNWaXNpb24wHhcNMjQwMTAxMDAwMDAwWhcN
MjUwMTAxMDAwMDAwWjAaMRgwFgYDVQQDEw9hcGkuZXhhbXBsZS5jb20wWTATBgcq
hkjOPQIBBggqhkjOPQMBBwNCAARexample+key+data+here+for+display+only
MA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDSAAwRQIhADemo001SignatureX
AiBExample002SignatureYYYYYYYYYYYYYYYYYYYYYYYYYYYYYYY==
-----END CERTIFICATE-----'),
  ('cdn.example.com',
   'CN=TLSVision CA, O=TLSVision',
   'CN=cdn.example.com',
   NOW() - INTERVAL '60 days',
   NOW() + INTERVAL '305 days',
   'SHA256:1B:2C:3D:4E:5F:6A:7B:8C:9D:0E:1F:2A:3B:4C:5D:6E',
   'TLSv1.3','TLS_AES_128_GCM_SHA256',
   '-----BEGIN CERTIFICATE-----
MIIBpDCCAQugAwIBAgIUDemo002wCgYIKoZIzj0EAwIwLDEVMBMGA1UEAxMMVExT
VmlzaW9uIENBMRMwEQYDVQQKEwpUTFNWaXNpb24wHhcNMjQwMTAxMDAwMDAwWhcN
MjUwMTAxMDAwMDAwWjAaMRgwFgYDVQQDEw9jZG4uZXhhbXBsZS5jb20wWTATBgcq
hkjOPQIBBggqhkjOPQMBBwNCAARexample+cdn+key+data+here+display+only
MA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDSAAwRQIhADemo002SignatureX
AiBExample003SignatureZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ==
-----END CERTIFICATE-----'),
  ('localhost',
   'CN=TLSVision CA, O=TLSVision',
   'CN=localhost',
   NOW() - INTERVAL '1 day',
   NOW() + INTERVAL '364 days',
   'SHA256:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
   'TLSv1.3','TLS_AES_256_GCM_SHA384',
   '-----BEGIN CERTIFICATE-----
MIIBpDCCAQugAwIBAgIULocalhost001wCgYIKoZIzj0EAwIwLDEVMBMGA1UEAxMM
VExTVmlzaW9uIENBMRMwEQYDVQQKEwpUTFNWaXNpb24wHhcNMjQwMTAxMDAwMDAw
WhcNMjUwMTAxMDAwMDAwWjAUMRIwEAYDVQQDEwlsb2NhbGhvc3QwWTATBgcqhkjO
PQIBBggqhkjOPQMBBwNCAARlocalhost+key+data+here+for+display+purposes
MA8GA1UdEwEB/wQFMAMBAf8wCgYIKoZIzj0EAwIDSAAwRQIhALocalhost001SigX
AiBLocalhost002SignatureAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==
-----END CERTIFICATE-----')
ON CONFLICT DO NOTHING;

-- ── Seed comparisons (linked to demo flows) ─────────────────────────────────
INSERT INTO comparisons (flow_id, byte_diffs, total_bytes, diff_percent, entropy_delta, identical, diff_summary)
SELECT id, 38,  1024, 3.7,  3.71, false, '{"regions":[{"start":0,"end":15,"type":"differ"},{"start":16,"end":1023,"type":"match"}]}'::jsonb  FROM flows WHERE flow_id='flow-demo-001'
ON CONFLICT DO NOTHING;
INSERT INTO comparisons (flow_id, byte_diffs, total_bytes, diff_percent, entropy_delta, identical, diff_summary)
SELECT id, 57,  2048, 2.8,  2.86, false, '{"regions":[{"start":0,"end":31,"type":"differ"},{"start":32,"end":2047,"type":"match"}]}'::jsonb  FROM flows WHERE flow_id='flow-demo-002'
ON CONFLICT DO NOTHING;
INSERT INTO comparisons (flow_id, byte_diffs, total_bytes, diff_percent, entropy_delta, identical, diff_summary)
SELECT id, 86,  4096, 2.1,  2.12, false, '{"regions":[{"start":0,"end":63,"type":"differ"},{"start":64,"end":4095,"type":"match"}]}'::jsonb  FROM flows WHERE flow_id='flow-demo-005'
ON CONFLICT DO NOTHING;
INSERT INTO comparisons (flow_id, byte_diffs, total_bytes, diff_percent, entropy_delta, identical, diff_summary)
SELECT id, 15,  768,  1.9,  3.36, false, '{"regions":[{"start":0,"end":14,"type":"differ"},{"start":15,"end":767,"type":"match"}]}'::jsonb   FROM flows WHERE flow_id='flow-demo-006'
ON CONFLICT DO NOTHING;
