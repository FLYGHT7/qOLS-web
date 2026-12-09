CREATE TABLE ols_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_hash bytea NOT NULL,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  wkid integer NOT NULL,
  classification text NOT NULL,
  code text NOT NULL,
  arp_elevation double precision NOT NULL,
  runway_geojson jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ols_projects_owner_idx ON ols_projects (owner_hash, updated_at DESC);

CREATE TABLE ols_calculations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES ols_projects(id) ON DELETE CASCADE,
  surface_type text NOT NULL,
  params jsonb NOT NULL,
  features jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, surface_type)
);
