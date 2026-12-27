import type { ShipmentStatus } from '@/domain/entities/Shipment';
export function customerStep(
  status: ShipmentStatus,
  assigned = false,
  ready = false,
  vehicleArrived = false,
) {
  switch (status) {
    case 'received':
      return assigned
        ? 'حُجزت شحنتك على رحلة وهي بانتظار التحميل.'
        : 'استلم فرع الإرسال الطرد ويعمل على حجز رحلة له.';
    case 'loaded':
      return 'تم تحميل الشحنة بانتظار انطلاق الرحلة.';
    case 'in_transit':
      if (vehicleArrived) return 'وصلت المركبة إلى فرع الوجهة، بانتظار مطابقة الطرد عند التفريغ.';
      return 'غادرت الشحنة فرع الإرسال وهي في الطريق إلى فرع الوجهة.';
    case 'arrived':
      return ready
        ? 'شحنتك جاهزة للاستلام. أحضر إثبات الهوية ورمز التسليم إلى فرع الوجهة.'
        : 'وصل الطرد إلى فرع الوجهة. انتظر تأكيد جاهزيته قبل التوجّه للاستلام.';
    case 'delivered':
      return 'اكتمل التسليم للمستلم.';
    case 'issue':
      return 'هناك مشكلة قيد المتابعة. تواصل مع فرع الإرسال واذكر رقم البوليصة.';
    case 'returned':
      return 'سُجّل إرجاع الشحنة. راجع فرع الإرسال لمعرفة التفاصيل.';
  }
}
