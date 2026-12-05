export interface SelectionNotifyPayload {
  toEmail?: string | null;
  fullName?: string | null;
  nip?: string | null;
  statusCode: string;
  vacancyCode?: string | null;
  vacancyTitle?: string | null;
  clientName?: string | null;
  notes?: string | null;
  samaptaScore?: number | null;
}

export async function triggerSelectionStatusEmail(
  payload: SelectionNotifyPayload
): Promise<string> {
  if (!payload.toEmail || !String(payload.toEmail).includes('@')) {
    return '';
  }

  try {
    const res = await fetch('/api/notify-selection-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await res.json().catch(() => ({}));
    if (data?.sent) {
      return ` Email notifikasi otomatis terkirim ke ${payload.toEmail}.`;
    }
    return '';
  } catch {
    return '';
  }
}