// Resolve old simultaneous commitments in one order so they cannot mutually block.
const priority = (alias: string) => `(CASE ${alias}.status WHEN 'arrived' THEN 0
 WHEN 'in_transit' THEN 1 WHEN 'loading' THEN 2 ELSE 3 END, ${alias}.departure_at, ${alias}.id)`;
export const dispatchBlocker = `LEFT JOIN LATERAL (
 SELECT x.id, CASE WHEN x.driver_id=t.driver_id THEN 'driver' ELSE 'vehicle' END AS kind
 FROM v_dispatch_commitments d JOIN trips x ON x.id=d.id
 WHERE x.company_id=t.company_id AND x.id<>t.id AND t.status<>'closed'
 AND (x.driver_id=t.driver_id OR x.vehicle_id=t.vehicle_id)
 AND (d.active OR x.driver_ready_at IS NOT NULL)
 AND ((t.status='scheduled' AND t.driver_ready_at IS NULL) OR ${priority('x')} < ${priority('t')})
 ORDER BY ${priority('x')} LIMIT 1
) busy ON true`;
