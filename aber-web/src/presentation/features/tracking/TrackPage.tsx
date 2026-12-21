import type { JSX } from 'react';
import { useState, type FormEvent } from 'react';

import { PublicLayout } from '@/presentation/layouts/PublicLayout';
import { Button } from '@/presentation/components/ui/Button';
import { Card } from '@/presentation/components/ui/Card';
import { Input } from '@/presentation/components/ui/Input';
import { StatusBadge } from '@/presentation/components/ui/StatusBadge';
import { Timeline } from '@/presentation/components/ui/Timeline';
import { useTrackShipment } from './hooks/useTrackShipment';

// Public page: no login needed.
export function TrackPage(): JSX.Element {
  const [number, setNumber] = useState('');
  const { track, result, loading, error } = useTrackShipment();

  const onSubmit = (event: FormEvent): void => {
    event.preventDefault();
    if (number.trim()) track(number.trim().toUpperCase()).catch(() => undefined);
  };

  return (
    <PublicLayout
      title="أين شحنتك الآن؟"
      description="أدخل رقم البوليصة المطبوع على إيصال الشحن للاطّلاع على آخر حالة مسجّلة ومسار الشحنة."
    >
      <Card>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Input
            label="رقم البوليصة"
            dir="ltr"
            className="text-start"
            placeholder="AB260000001"
            autoComplete="off"
            maxLength={30}
            value={number}
            onChange={(e) => setNumber(e.target.value)}
          />
          <Button type="submit" disabled={!number.trim()} loading={loading}>
            تتبّع
          </Button>
        </form>
        {error && (
          <p role="alert" className="mt-4 rounded-md bg-danger/10 px-3 py-2 text-danger">
            {error}
          </p>
        )}
      </Card>

      {result && (
        <Card role="status" className="w-full">
          <div className="flex items-center justify-between gap-3">
            <span dir="ltr" className="font-mono font-bold text-navy-900">
              {result.trackingNumber}
            </span>
            <StatusBadge status={result.status} />
          </div>
          <p className="mt-2 text-muted">
            {result.originGovernorate} ← {result.destGovernorate}
          </p>
          <h2 className="mt-4 mb-2 font-bold text-navy-900">سجل الشحنة</h2>
          <Timeline items={result.history} />
        </Card>
      )}
    </PublicLayout>
  );
}
