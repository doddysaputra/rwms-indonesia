import { NextResponse } from 'next/server';

interface StatusTemplate {
  subjectPrefix: string;
  badgeText: string;
  headline: string;
  description: string;
  nextStep: string;
}

function resolveStatusTemplate(rawStatus: string): StatusTemplate {
  const code = String(rawStatus || '').trim().toUpperCase();

  switch (code) {
    case 'DOCUMENT_VERIFIED':
      return {
        subjectPrefix: 'Berkas Administrasi Terverifikasi',
        badgeText: 'BERKAS TERVERIFIKASI',
        headline: 'Dokumen Lamaran Anda Telah Diverifikasi Lengkap',
        description:
          'Tim Rekrutmen PT. Bani Ismail Indonesia telah memverifikasi kelengkapan berkas administrasi Anda. Tahap selanjutnya adalah penilaian Kesamaptaan Jasmani & Pemeriksaan Fisik.',
        nextStep:
          'Pastikan nomor WhatsApp Anda aktif dan siapkan Kartu Bukti Pendaftaran + QR NIP beserta dokumen asli (KTP, Ijazah, SKCK, KTA/Sertifikat).',
      };
    case 'SAMAPTA_SCHEDULED':
      return {
        subjectPrefix: 'Jadwal Tes Kesamaptaan Jasmani & Cek Fisik',
        badgeText: 'JADWAL SAMAPTA & FISIK',
        headline: 'Anda Dijadwalkan Mengikuti Tes Samapta & Pemeriksaan Fisik',
        description:
          'Berkas Anda telah memenuhi syarat administrasi dan dijadwalkan untuk mengikuti seleksi Kesamaptaan Jasmani serta Pemeriksaan Kesehatan/Fisik.',
        nextStep:
          'Wajib membawa cetak Kartu Bukti Pendaftaran + QR NIP dari Portal Pelamar saat hadir di lokasi seleksi.',
      };
    case 'PROMOTED':
      return {
        subjectPrefix: 'Lolos Screening & Masuk Talent Pool (READY)',
        badgeText: 'LOLOS SCREENING • READY',
        headline: 'Selamat! Anda Lolos Tahap Screening & Masuk Talent Pool',
        description:
          'Profil dan kualifikasi Anda telah dinyatakan memenuhi standar perusahaan dan masuk dalam daftar kandidat siap penempatan (Talent Pool).',
        nextStep:
          'Tim Operasional akan melakukan plotting kebutuhan sesuai posisi dan cabang pilihan Anda.',
      };
    case 'RESERVED':
      return {
        subjectPrefix: 'Terplotting pada Kuota Kebutuhan Posisi / Klien',
        badgeText: 'TERPLOTTING KUOTA (RESERVED)',
        headline: 'Profil Anda Masuk Daftar Kandidat Terpilih pada Kuota Lowongan',
        description:
          'Tim HR & Operasional telah mem-plotting profil Anda ke dalam kuota kebutuhan posisi/mitra klien terkait.',
        nextStep:
          'Mohon menunggu konfirmasi jadwal wawancara klien atau penerbitan kontrak penempatan melalui WhatsApp dan Portal Pelamar.',
      };
    case 'INTERVIEW_CLIENT':
      return {
        subjectPrefix: 'Undangan Interview Pengguna Jasa (Klien)',
        badgeText: 'TAHAP INTERVIEW KLIEN',
        headline: 'Anda Dijadwalkan Mengikuti Tahap Interview Klien',
        description:
          'Kualifikasi Anda telah lolos evaluasi internal dan diajukan ke tahap wawancara/konfirmasi dengan pihak pengguna jasa (klien).',
        nextStep:
          'Siapkan pakaian rapi dan pantau pesan WhatsApp dari koordinator rekrutmen kami untuk waktu dan lokasi pelaksanaan.',
      };
    case 'APPROVED':
      return {
        subjectPrefix: 'Lulus Seleksi Klien & Persiapan PKWT / Surat Tugas',
        badgeText: 'LULUS INTERVIEW • SIAP PKWT',
        headline: 'Selamat! Anda Dinyatakan Lulus Seleksi Penempatan',
        description:
          'Anda telah disetujui untuk penempatan pada posisi/mitra klien terkait. Tim HR sedang menyiapkan dokumen PKWT dan Surat Tugas resmi Anda.',
        nextStep:
          'Silakan pantau Portal Pelamar atau hubungi cabang terkait untuk jadwal penandatanganan PKWT dan pengarahan awal (onboarding).',
      };
    case 'REJECTED':
      return {
        subjectPrefix: 'Informasi Hasil Evaluasi Seleksi Lamaran',
        badgeText: 'BELUM MEMENUHI KUALIFIKASI',
        headline: 'Pembaruan Status Lamaran Anda',
        description:
          'Terima kasih atas ketertarikan Anda bergabung bersama PT. Bani Ismail Indonesia. Berdasarkan hasil evaluasi saat ini, lamaran pada posisi terkait belum dapat dilanjutkan ke tahap berikutnya.',
        nextStep:
          'Anda tetap dapat memantau status lamaran pada posisi lain yang terdaftar di akun Portal Pelamar Anda.',
      };
    default:
      return {
        subjectPrefix: `Pembaruan Status Seleksi (${code || 'PROSES'})`,
        badgeText: code || 'STATUS DIPERBARUI',
        headline: 'Terdapat Pembaruan pada Proses Seleksi Anda',
        description:
          'Tim Rekrutmen PT. Bani Ismail Indonesia telah memperbarui status proses lamaran Anda di sistem RWMS.',
        nextStep:
          'Silakan masuk ke Portal Pelamar untuk melihat rincian tahap seleksi terkini.',
      };
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      toEmail,
      fullName,
      nip,
      statusCode,
      vacancyCode,
      vacancyTitle,
      clientName,
      notes,
      samaptaScore,
    } = body || {};

    if (!toEmail || !String(toEmail).includes('@')) {
      return NextResponse.json({
        sent: false,
        skipped: true,
        message: 'Email pelamar belum tersedia sehingga notifikasi email dilewati.',
      });
    }

    const tpl = resolveStatusTemplate(String(statusCode || ''));
    const portalBaseUrl =
      process.env.NEXT_PUBLIC_SITE_URL || 'https://rwms-indonesia.vercel.app';
    const portalUrl = `${portalBaseUrl.replace(/\/$/, '')}/portal`;
    const cleanNip = String(nip || '').trim();
    const verifyUrl = cleanNip
      ? `${portalBaseUrl.replace(/\/$/, '')}/verify/${encodeURIComponent(cleanNip)}`
      : portalUrl;

    const vacancyLabel = [vacancyCode, vacancyTitle]
      .filter((x) => Boolean(String(x || '').trim()))
      .join(' — ');

    const subject = `[RWMS] ${tpl.subjectPrefix} - PT. Bani Ismail Indonesia`;

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; color: #3B261D; max-width: 600px; margin: 0 auto; border: 1px solid #E2A97E; border-radius: 14px; overflow: hidden; background-color: #FFFFFF;">
        <div style="background-color: #3B261D; padding: 20px 24px; color: #FFFFFF;">
          <p style="margin: 0; font-size: 15px; font-weight: bold; letter-spacing: 0.5px; color: #E2A97E;">
            PT. BANI ISMAIL INDONESIA
          </p>
          <p style="margin: 4px 0 0 0; font-size: 11px; color: #E5E7EB;">
            SISTEM REKRUTMEN &amp; MANAJEMEN TENAGA KERJA (RWMS)
          </p>
        </div>

        <div style="padding: 24px;">
          <span style="display: inline-block; background-color: #FAF0E6; border: 1px solid #B87A68; color: #3B261D; font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 999px;">
            ${tpl.badgeText}
          </span>

          <h2 style="margin: 14px 0 10px 0; font-size: 18px; color: #3B261D;">
            ${tpl.headline}
          </h2>

          <p style="margin: 0 0 12px 0; font-size: 14px;">
            Yth. <strong>${fullName || 'Pelamar / Kandidat'}</strong>${cleanNip ? ` (NIP: <strong>${cleanNip}</strong>)` : ''},
          </p>

          <p style="margin: 0 0 16px 0; font-size: 14px; line-height: 1.6; color: #4A3227;">
            ${tpl.description}
          </p>

          <table style="width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; background-color: #FDF8F3; border: 1px solid #E5D5CC;">
            ${
              vacancyLabel
                ? `<tr><td style="padding: 8px 12px; font-weight: bold; width: 150px;">Posisi / Lowongan</td><td style="padding: 8px 12px;">: ${vacancyLabel}</td></tr>`
                : ''
            }
            ${
              clientName
                ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Mitra / Penempatan</td><td style="padding: 8px 12px;">: ${clientName}</td></tr>`
                : ''
            }
            ${
              Number(samaptaScore || 0) > 0
                ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Nilai Samapta</td><td style="padding: 8px 12px;">: ${samaptaScore}</td></tr>`
                : ''
            }
            ${
              notes
                ? `<tr><td style="padding: 8px 12px; font-weight: bold;">Catatan Tim HR</td><td style="padding: 8px 12px;">: ${notes}</td></tr>`
                : ''
            }
          </table>

          <p style="margin: 0 0 20px 0; font-size: 13px; line-height: 1.5; color: #4E6B4B; font-weight: bold;">
            Langkah Selanjutnya: ${tpl.nextStep}
          </p>

          <div style="margin: 22px 0;">
            <a href="${portalUrl}" style="display: inline-block; background-color: #3B261D; color: #E2A97E; text-decoration: none; font-weight: bold; font-size: 13px; padding: 11px 20px; border-radius: 10px;">
              Buka Portal Pelamar
            </a>
            ${
              cleanNip
                ? `<a href="${verifyUrl}" style="display: inline-block; margin-left: 10px; background-color: #FAF0E6; border: 1px solid #B87A68; color: #3B261D; text-decoration: none; font-weight: bold; font-size: 13px; padding: 10px 16px; border-radius: 10px;">
                    Cek Status QR NIP
                  </a>`
                : ''
            }
          </div>

          <p style="margin-top: 24px; padding-top: 14px; border-top: 1px solid #E5D5CC; font-size: 12px; color: #7A5140;">
            Hormat kami,<br/>
            <strong>Tim Rekrutmen &amp; HR &mdash; PT. Bani Ismail Indonesia</strong>
          </p>
        </div>
      </div>
    `;

    const resendKey = process.env.RESEND_API_KEY;
    const fromEmail =
      process.env.RESEND_FROM_EMAIL ||
      process.env.MAIL_FROM ||
      'HR PT. Bani Ismail Indonesia <onboarding@resend.dev>';

    if (!resendKey) {
      return NextResponse.json({
        sent: false,
        skipped: true,
        message: 'RESEND_API_KEY belum dikonfigurasi; notifikasi email dilewati.',
      });
    }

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
      return NextResponse.json({
        sent: false,
        provider: 'resend',
        message:
          resData?.message ||
          `Resend menolak pengiriman notifikasi (${res.status}).`,
      });
    }

    return NextResponse.json({
      sent: true,
      provider: 'resend',
      id: resData?.id || null,
      message: `Notifikasi email otomatis terkirim ke ${toEmail}.`,
    });
  } catch (err) {
    return NextResponse.json({
      sent: false,
      message:
        err instanceof Error ? err.message : 'Gagal mengirim notifikasi email.',
    });
  }
}