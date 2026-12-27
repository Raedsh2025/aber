// Shared public projection. Never include log notes, actors or trip identifiers.
// An arrival of the vehicle is distinct from a parcel scan and branch custody.
export const journeySql = `(
 SELECT json_agg(json_build_object('event', event, 'changedAt', stamp) ORDER BY stamp, seq)
 FROM (
   SELECT CASE
     WHEN status='received' AND lag(status) OVER (ORDER BY id)='received' AND note ~ '^إسناد إلى الرحلة [0-9a-fA-F-]{36}$' THEN 'assigned'
     WHEN status='received' AND lag(status) OVER (ORDER BY id)='received' AND note ~ '^فك الإسناد عن الرحلة [0-9a-fA-F-]{36}$' THEN 'released'
     WHEN status IS DISTINCT FROM lag(status) OVER (ORDER BY id) THEN status::text
   END AS event, changed_at AS stamp, id AS seq
   FROM shipment_status_log WHERE shipment_id=s.id
   UNION ALL SELECT 'requested',created_at,0 FROM shipping_requests WHERE shipment_id=s.id
   UNION ALL SELECT 'vehicle',arrived_at,0 FROM trips WHERE id=s.trip_id
   UNION ALL SELECT 'custody',s.accepted_at,0
 ) events WHERE event IS NOT NULL AND stamp IS NOT NULL
)`;
