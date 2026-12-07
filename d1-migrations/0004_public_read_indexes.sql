CREATE INDEX IF NOT EXISTS app_wood_types_published_sort_idx ON app_wood_types(status, sort);
CREATE INDEX IF NOT EXISTS app_project_images_project_sort_idx ON app_project_images(project_id, sort);
