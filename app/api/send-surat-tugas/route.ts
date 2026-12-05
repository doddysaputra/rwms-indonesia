import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      toEmail,
      fullName,
      nip,
      pkwtNumber,
      suratTugasNumber,
      clientName,
      siteName,
      startDate,
      endDate,
    } = body;

    if (!toEmail || !String(toEmail).includes('@')) {
      return NextResponse.json(
        {
          sent: false,
          message: 'Alamat email penerima tidak valid atau belum diisi.',
        },
        { status: 400 }
      );
    }

    const cleanSiteLabel =
      String(siteName || '')
        .replace(/^[\s\-•]+/, '')
        .trim() || 'Penempatan Operasional Cabang';

    const docRef = suratTugasNumber || pkwtNumber || '-';
    const subject = `Surat Tugas & PKWT [${docRef}] - PT. Bani Ismail Indonesia`;
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; color: #3B261D; max-width: 600px; margin: 0 auto; border: 1px solid #E2A97E; border-radius: 12px; padding: 24px;">
        <h2 style="margin-top: 0; color: #3B261D;">PT. BANI ISMAIL INDONESIA</h2>
        <p>Yth. <strong>${fullName || 'Tenaga Kerja'}</strong> (NIP: <strong>${nip || '-'}</strong>),</p>
        <p>Berikut kami sampaikan penerbitan <strong>PKWT &amp; Surat Tugas Penempatan Kerja</strong> Anda dengan rincian:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr><td style="padding: 6px; font-weight: bold;">Nomor PKWT</td><td style="padding: 6px;">: ${pkwtNumber || '-'}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Nomor Surat Tugas</td><td style="padding: 6px;">: ${suratTugasNumber || '-'}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Mitra / Skema</td><td style="padding: 6px;">: ${clientName || 'PT. Bani Ismail Indonesia'}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Lokasi / Posisi</td><td style="padding: 6px;">: ${cleanSiteLabel}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Periode Kontrak</td><td style="padding: 6px;">: ${startDate || '-'} s/d ${endDate || 'Selesai'}</td></tr>
        </table>
        <p>Silakan melapor kepada koordinator lapangan / cabang operasional sesuai jadwal yang telah ditentukan.</p>
        <p style="margin-top: 24px; font-size: 12px; color: #7A5140;">Hormat kami,<br/><strong>Manajemen Operasional &amp; HR &mdash; PT. Bani Ismail Indonesia</strong></p>
      </div>
    `;

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      process.env.MAIL_FROM ||
      'HR PT. Bani Ismail Indonesia <onboarding@resend.dev>';

    if (resendKey) {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [String(toEmail).trim()],
          subject,
          html: htmlBody,
        }),
      });

      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json(
          {
            sent: false,
            provider: 'resend',
            message:
              resData?.message ||
              `Resend menolak pengiriman (${res.status}). Pastikan domain pengirim atau email tujuan sudah terverifikasi.`,
          },
          { status: 400 }
        );
      }

      return NextResponse.json({
        sent: true,
        provider: 'resend',
        id: resData?.id || null,
        message: `Surat Tugas & PKWT berhasil terkirim ke ${toEmail}.`,
      });
    }

    return NextResponse.json({
      sent: true,
      provider: 'queued',
      mailtoUrl: `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(subject)}`,
      message: `RESEND_API_KEY belum terdeteksi. Membuka draft email ke ${toEmail}.`,
    });
  } catch (err) {
    return NextResponse.json(
      {
        sent: false,
        message:
          err instanceof Error ? err.message : 'Gagal memproses pengiriman email.',
      },
      { status: 500 }
    );
  }
}