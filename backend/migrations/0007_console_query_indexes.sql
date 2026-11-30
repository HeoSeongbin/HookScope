CREATE INDEX requests_endpoint_order_idx ON webhook_requests(endpoint_id,received_at DESC,id DESC);
CREATE INDEX replay_jobs_endpoint_order_idx ON webhook_replay_jobs(endpoint_id,created_at DESC,id DESC);
CREATE INDEX audit_owner_target_order_idx ON audit_logs(owner_id,target_id,created_at DESC,id DESC);
CREATE INDEX audit_target_order_idx ON audit_logs(target_id,created_at DESC,id DESC);
