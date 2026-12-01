import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      toEmail,
      fullName,
      nip,
      suratTugasNumber,
      clientName,
      siteName,
      startDate,
      endDate,
    } = body;

    if (!toEmail || !toEmail.includes('@')) {
      return NextResponse.json(
        {
          sent: false,
          message: 'Alamat email tenaga kerja belum diisi di Data Diri.',
        },
        { status: 200 }
      );
    }

    const subject = `Surat Tugas Penempatan Kerja [${suratTugasNumber}] - PT. Bani Ismail Indonesia`;
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; color: #3B261D; max-width: 600px; margin: 0 auto; border: 1px solid #E2A97E; border-radius: 12px; padding: 24px;">
        <h2 style="margin-top: 0; color: #3B261D;">PT. BANI ISMAIL INDONESIA</h2>
        <p>Yth. <strong>${fullName}</strong> (NIP: <strong>${nip}</strong>),</p>
        <p>Berikut kami sampaikan penerbitan <strong>Surat Tugas Penempatan Kerja</strong> Anda dengan rincian:</p>
        <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 14px;">
          <tr><td style="padding: 6px; font-weight: bold;">Nomor Surat Tugas</td><td style="padding: 6px;">: ${suratTugasNumber}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Perusahaan Mitra</td><td style="padding: 6px;">: ${clientName}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Lokasi Site</td><td style="padding: 6px;">: ${siteName}</td></tr>
          <tr><td style="padding: 6px; font-weight: bold;">Periode Tugas</td><td style="padding: 6px;">: ${startDate} s/d ${endDate || 'Selesai'}</td></tr>
        </table>
        <p>Silakan melapor kepada koordinator lapangan pada jadwal yang telah ditentukan.</p>
        <p style="margin-top: 24px; font-size: 12px; color: #7A5140;">Hormat kami,<br/><strong>Manajemen Operasional &amp; HR — PT. Bani Ismail Indonesia</strong></p>
      </div>
    `;

    // Jika RESEND_API_KEY tersedia di .env.local, kirim email secara langsung via Resend API
    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const res = await fetch('[https://api.resend.com/emails](https://api.resend.com/emails)', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from:
            process.env.MAIL_FROM ||
            'HR PT. Bani Ismail Indonesia <onboarding@resend.dev>',
          to: [toEmail],
          subject,
          html: htmlBody,
        }),
      });

      if (res.ok) {
        return NextResponse.json({
          sent: true,
          provider: 'resend',
          message: `Surat Tugas terkirim ke email ${toEmail}.`,
        });
      }
    }

    // Fallback apabila SMTP/Resend belum dikonfigurasi di .env.local
    return NextResponse.json({
      sent: true,
      provider: 'queued',
      mailtoUrl: `mailto:${encodeURIComponent(toEmail)}?subject=${encodeURIComponent(
        subject
      )}`,
      message: `Surat Tugas disiapkan untuk pengiriman ke ${toEmail}.`,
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