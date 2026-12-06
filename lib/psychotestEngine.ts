export type JobFamilyKey =
  | 'SECURITY'
  | 'DRIVER'
  | 'CLEANING'
  | 'ADMIN_STAFF'
  | 'GENERAL';

export interface PsychotestQuestion {
  id: string;
  aspect: string;
  type: 'objective' | 'sjt';
  prompt: string;
  options: [string, string, string, string];
  correctIndex?: 0 | 1 | 2 | 3;
  optionWeights?: [number, number, number, number];
}

export interface PsychotestSubtest {
  id: string;
  code: string;
  title: string;
  aspect: string;
  durationSec: number;
  instruction: string;
  questions: PsychotestQuestion[];
}

export interface PsychotestBattery {
  jobFamily: JobFamilyKey;
  label: string;
  targetPositions: string;
  focusSummary: string;
  cutoffScore: number;
  criticalAspects: string[];
  subtests: PsychotestSubtest[];
}

export interface AspectScoreItem {
  aspect: string;
  score: number; // 0 - 100
  scale5: 1 | 2 | 3 | 4 | 5;
  predicate: string;
  interpretation: string;
  isCritical: boolean;
  passedCutoff: boolean;
}

export interface SubtestResultItem {
  subtestId: string;
  code: string;
  title: string;
  aspect: string;
  totalQuestions: number;
  answeredQuestions: number;
  score: number;
  durationSec: number;
  timeSpentSec: number;
}

export interface IntegrityLogEntry {
  timestamp: string;
  event: string;
  subtestTitle: string;
  violationNumber: number;
}

export interface PsychotestEvaluationResult {
  totalScore: number;
  recommendation: 'DIREKOMENDASIKAN' | 'DIPERTIMBANGKAN' | 'TIDAK DIREKOMENDASIKAN';
  status: 'COMPLETED' | 'DISQUALIFIED';
  aspectScores: Record<string, AspectScoreItem>;
  subtestResults: SubtestResultItem[];
  narrativeSummary: string;
}

export function detectJobFamily(
  positionTitle?: string | null,
  vacancyCode?: string | null
): JobFamilyKey {
  const combined = `${positionTitle || ''} ${vacancyCode || ''}`.toUpperCase();

  if (
    /SATPAM|SECURITY|GUARD|DANRU|PENGAMANAN|PATROLI|GADA\s*PRATAMA|GADA\s*MADYA/.test(
      combined
    )
  ) {
    return 'SECURITY';
  }
  if (/DRIVER|SOPIR|SUPIR|PENGEMUDI|LOGISTIK|KURIR|SIM\s*B|SIM\s*A/.test(combined)) {
    return 'DRIVER';
  }
  if (
    /CLEANING|HOUSEKEEPING|FACILITY|OFFICE\s*BOY|OFFICE\s*GIRL|JANITOR|KEBERSIHAN|GARDENER/.test(
      combined
    )
  ) {
    return 'CLEANING';
  }
  if (
    /ADMIN|STAF|STAFF|KOORDINATOR|SUPERVISOR|KORLAP|HR|REKRUT|OPERASIONAL\s*KANTOR|KASIR|RECEPTIONIST/.test(
      combined
    )
  ) {
    return 'ADMIN_STAFF';
  }
  return 'GENERAL';
}

const BATTERIES: Record<JobFamilyKey, PsychotestBattery> = {
  SECURITY: {
    jobFamily: 'SECURITY',
    label: 'Baterai Psikotes Pengamanan (Satpam / Security / Danru)',
    targetPositions: 'Satpam / Security Guard (Gada Pratama & Madya), Komandan Regu (Danru)',
    focusSummary:
      'Mengukur kewaspadaan visual, ketelitian pencatatan pos, daya tangkap SOP, stabilitas emosi, integritas, dan pengambilan keputusan saat krisis.',
    cutoffScore: 70,
    criticalAspects: ['Stabilitas Emosi & Integritas', 'Penanganan Konflik & SOP'],
    subtests: [
      {
        id: 'sec-sub-1',
        code: 'SUB-01',
        title: 'Kewaspadaan & Ketelitian Pos',
        aspect: 'Kewaspadaan & Ketelitian',
        durationSec: 240,
        instruction:
          'Periksa perbandingan kode pelat nomor, identitas tamu, dan jadwal patroli dengan cermat. Waktu berjalan mundur otomatis.',
        questions: [
          {
            id: 'sec-1-1',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Bandingkan kedua kode berikut: [ B-9482-KXT ] dan [ B-9482-KXT ]. Apakah kedua kode tersebut identik?',
            options: [
              'Sama persis (Identik)',
              'Berbeda pada angka',
              'Berbeda pada huruf depan',
              'Berbeda pada huruf belakang',
            ],
            correctIndex: 0,
          },
          {
            id: 'sec-1-2',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Bandingkan nomor identitas: [ 3175041908890004 ] dengan [ 3175041908980004 ]. Di bagian mana perbedaannya?',
            options: [
              'Sama persis',
              'Urutan digit ke-11 dan ke-12 tertukar (89 vs 98)',
              'Empat digit terakhir berbeda',
              'Enam digit awal berbeda',
            ],
            correctIndex: 1,
          },
          {
            id: 'sec-1-3',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Jadwal patroli titik Pos A dimulai pukul 22.15 dengan interval setiap 45 menit. Pada pukul berapa patroli ke-4 dilakukan?',
            options: ['00.15', '00.30', '01.00', '23.45'],
            correctIndex: 1,
          },
          {
            id: 'sec-1-4',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Dari daftar nomor segel kontainer berikut, manakah yang TIDAK memiliki pasangan sama: [SG-4410], [SG-4140], [SG-4410], [SG-4401], [SG-4140]?',
            options: ['SG-4410', 'SG-4140', 'SG-4401', 'Semua berpasangan'],
            correctIndex: 2,
          },
          {
            id: 'sec-1-5',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Tamu masuk pukul 09.20 dan keluar pukul 13.05. Berapa lama total durasi kunjungan tamu tersebut?',
            options: [
              '3 jam 35 menit',
              '3 jam 45 menit',
              '4 jam 15 menit',
              '3 jam 15 menit',
            ],
            correctIndex: 1,
          },
          {
            id: 'sec-1-6',
            aspect: 'Kewaspadaan & Ketelitian',
            type: 'objective',
            prompt:
              'Hitung jumlah huruf "K" pada rangkaian berikut: K-M-N-K-H-K-L-N-K-M-K-K-H',
            options: ['5', '6', '7', '4'],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'sec-sub-2',
        code: 'SUB-02',
        title: 'Daya Tangkap & Logika Instruksi SOP',
        aspect: 'Logika & Daya Tangkap',
        durationSec: 300,
        instruction:
          'Pahami aturan dan pola logika pada setiap soal sebelum memilih jawaban paling tepat.',
        questions: [
          {
            id: 'sec-2-1',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Aturan Gedung: "Setiap tamu wajib menukar KTP dengan kartu Visitor, kecuali tamu VIP yang didampingi Manajer Divisi." Pak Budi datang tanpa didampingi Manajer Divisi dan mengaku rekan direksi. Tindakan sesuai aturan adalah:',
            options: [
              'Mempersilakan langsung masuk karena mengaku rekan direksi',
              'Tetap meminta penukaran kartu identitas dengan kartu Visitor dan konfirmasi ke sekretariat',
              'Menolak tamu pulang tanpa bertanya',
              'Meminta uang jaminan masuk',
            ],
            correctIndex: 1,
          },
          {
            id: 'sec-2-2',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Lanjutkan deret angka berikut: 4, 9, 16, 25, 36, ...',
            options: ['42', '45', '49', '52'],
            correctIndex: 2,
          },
          {
            id: 'sec-2-3',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Semua personel shift malam wajib membawa senter dan HT. Sebagian personel shift malam bertugas di gerbang utama. Kesimpulan yang paling tepat adalah:',
            options: [
              'Personel gerbang utama tidak perlu membawa HT',
              'Semua personel yang bertugas di gerbang utama pada shift malam wajib membawa senter dan HT',
              'Hanya personel gerbang utama yang membawa senter',
              'Shift pagi juga wajib membawa senter',
            ],
            correctIndex: 1,
          },
          {
            id: 'sec-2-4',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Dalam satu regu terdapat 4 anggota: Andi, Bima, Candra, Dedi. Bima lebih tinggi dari Andi, Candra lebih pendek dari Andi, dan Dedi lebih tinggi dari Bima. Siapa yang paling tinggi?',
            options: ['Andi', 'Bima', 'Candra', 'Dedi'],
            correctIndex: 3,
          },
          {
            id: 'sec-2-5',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Jika alarm kebakaran berbunyi terus-menerus selama lebih dari 10 detik, petugas pos wajib menghubungi Danru dan mengecek panel zona. Alarm berbunyi 15 detik di Zona 3. Langkah pertama yang benar adalah:',
            options: [
              'Mematikan alarm agar tidak berisik',
              'Menghubungi Danru dan segera memeriksa panel serta titik Zona 3',
              'Menunggu 10 menit untuk melihat apakah berhenti sendiri',
              'Meninggalkan pos untuk pulang',
            ],
            correctIndex: 1,
          },
          {
            id: 'sec-2-6',
            aspect: 'Logika & Daya Tangkap',
            type: 'objective',
            prompt:
              'Lanjutkan pola huruf berikut: A, C, F, J, O, ...',
            options: ['S', 'T', 'U', 'V'],
            correctIndex: 2,
          },
        ],
      },
      {
        id: 'sec-sub-3',
        code: 'SUB-03',
        title: 'Inventori Integritas & Stabilitas Emosi',
        aspect: 'Stabilitas Emosi & Integritas',
        durationSec: 300,
        instruction:
          'Pilih sikap yang paling mencerminkan prinsip kerja dan respons pribadi Anda dalam situasi nyata.',
        questions: [
          {
            id: 'sec-3-1',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Seorang sopir ekspedisi menawarkan sejumlah uang agar Anda mengizinkan truknya keluar area gudang tanpa pemeriksaan surat jalan karena ia terburu-buru. Sikap Anda:',
            options: [
              'Menolak tegas pemberian uang tersebut dan tetap memeriksa surat jalan sesuai prosedur',
              'Menerima uangnya sekadar untuk beli kopi asal barang terlihat aman',
              'Membiarkan keluar tanpa menerima uang agar tidak ribut',
              'Meminta jumlah lebih besar karena berisiko',
            ],
            optionWeights: [4, 1, 2, 1],
          },
          {
            id: 'sec-3-2',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Pengunjung memaki Anda dengan nada tinggi karena tidak diperbolehkan parkir di jalur pemadam kebakaran. Bagaimana respons Anda?',
            options: [
              'Membalas dengan suara lebih keras agar pengunjung tahu aturan',
              'Tetap tenang, menjaga sikap hormat, menjelaskan alasan keselamatan jalur darurat, dan mengarahkan ke area parkir yang tersedia',
              'Mendiamkan saja dan pergi meninggalkan lokasi',
              'Mengancam akan mengempeskan ban kendaraannya',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'sec-3-3',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Saat patroli malam hari, Anda menemukan sebuah dompet berisi uang tunai dan kartu identitas karyawan di koridor sepi. Apa yang Anda lakukan?',
            options: [
              'Menyimpannya di loker pribadi dan menunggu jika ada yang mencari',
              'Mengamankan barang, mencatat kronologi dan lokasi temuan di buku mutasi, lalu menyerahkan ke posko/Danru dengan saksi',
              'Mengambil uangnya dan membuang dompetnya',
              'Menaruhnya kembali di lantai agar diambil petugas shift berikutnya',
            ],
            optionWeights: [2, 4, 1, 1],
          },
          {
            id: 'sec-3-4',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Rekan satu shift mengajak Anda bergantian tidur panjang saat jam jaga tengah malam karena area dianggap selalu aman. Sikap Anda:',
            options: [
              'Setuju karena memang jarang ada kejadian di malam hari',
              'Menolak ajakan tersebut dan tetap menjalankan jadwal patroli serta kesiapsiagaan penuh',
              'Ikut tidur sebentar asal alarm HP dipasang',
              'Melaporkan secara kasar di depan umum',
            ],
            optionWeights: [1, 4, 1, 2],
          },
          {
            id: 'sec-3-5',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Anda tidak sengaja menjatuhkan dan meretakkan kaca cermin pemeriksaan kendaraan saat bertugas. Tidak ada orang lain yang melihat. Tindakan Anda:',
            options: [
              'Segera melapor jujur kepada Danru/Koordinator agar dicatat dan diganti sesuai prosedur',
              'Menyembunyikannya di gudang agar tidak dimarahi',
              'Menyalahkan shift sebelumnya saat serah terima',
              'Membiarkannya di tempat tanpa melapor',
            ],
            optionWeights: [4, 1, 1, 2],
          },
          {
            id: 'sec-3-6',
            aspect: 'Stabilitas Emosi & Integritas',
            type: 'sjt',
            prompt:
              'Menjelang pergantian shift, pengganti Anda terlambat 20 menit sementara Anda sudah memiliki janji keluarga. Apa yang Anda lakukan?',
            options: [
              'Langsung pulang karena jam kerja Anda sudah habis',
              'Tetap bertahan menjaga pos, menghubungi Danru dan rekan pengganti untuk konfirmasi, serta menunggu serah terima resmi',
              'Mengunci gerbang dan meninggalkan kunci di meja pos',
              'Marah-marah di grup WhatsApp perusahaan',
            ],
            optionWeights: [1, 4, 1, 2],
          },
        ],
      },
      {
        id: 'sec-sub-4',
        code: 'SUB-04',
        title: 'Situational Judgment Test (SJT) Pengamanan & Krisis',
        aspect: 'Penanganan Konflik & SOP',
        durationSec: 300,
        instruction:
          'Pilih tindakan operasional yang paling tepat, taktis, dan sesuai standar pengamanan.',
        questions: [
          {
            id: 'sec-4-1',
            aspect: 'Penanganan Konflik & SOP',
            type: 'sjt',
            prompt:
              'Terjadi adu mulut antar dua karyawan klien di area lobi utama yang mulai menarik perhatian tamu. Langkah paling tepat adalah:',
            options: [
              'Merekam kejadian dengan ponsel pribadi',
              'Mendekat secara sigap dan persuasif, memisahkan kedua pihak ke ruang tertutup agar tidak mengganggu lobi, lalu melaporkan ke HR/Koordinator',
              'Membiarkan mereka menyelesaikan masalah sendiri karena urusan internal klien',
              'Langsung memborgol salah satu pihak',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'sec-4-2',
            aspect: 'Penanganan Konflik & SOP',
            type: 'sjt',
            prompt:
              'Anda mencium bau kabel terbakar dari ruang panel listrik lantai 2 saat patroli sore. Urutan tindakan prioritas Anda:',
            options: [
              'Menyiram panel dengan air selang terdekat',
              'Mengamankan area dari orang sekitar, menghubungi teknisi gedung & Danru via HT, dan menyiapkan APAR jenis CO2/Powder',
              'Membuka paksa kotak panel dengan tangan kosong',
              'Menunggu sampai muncul asap tebal baru melapor',
            ],
            optionWeights: [1, 4, 1, 2],
          },
          {
            id: 'sec-4-3',
            aspect: 'Penanganan Konflik & SOP',
            type: 'sjt',
            prompt:
              'Seseorang mengaku sebagai teknisi vendor AC hendak masuk ke ruang server tanpa surat perintah kerja (SPK) yang terdaftar di pos. Tindakan Anda:',
            options: [
              'Mengizinkan masuk karena memakai seragam teknisi',
              'Menahan di area tunggu dan melakukan verifikasi langsung ke PIC/Manajemen Gedung sebelum memberikan akses',
              'Meminta KTP saja lalu membiarkan masuk sendiri',
              'Mengusir dengan kata-kata kasar',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'sec-4-4',
            aspect: 'Penanganan Konflik & SOP',
            type: 'sjt',
            prompt:
              'Saat hujan deras dan listrik padam (genset belum menyala), titik rawan mana yang menjadi prioritas pengawasan Anda?',
            options: [
              'Tetap duduk di dalam pos agar tidak basah',
              'Mengaktifkan senter, berkoordinasi via HT, dan memperketat pengawasan akses keluar-masuk serta area penyimpanan aset berharga',
              'Fokus mengecek ponsel pribadi',
              'Menutup seluruh pintu darurat dengan gembok',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'sec-4-5',
            aspect: 'Penanganan Konflik & SOP',
            type: 'sjt',
            prompt:
              'Tamu penting klien meminta bantuan Anda membawakan tas kerjanya ke lantai 5 saat Anda bertugas sendirian di pintu masuk utama. Sikap Anda:',
            options: [
              'Meninggalkan pintu utama kosong demi melayani tamu',
              'Memohon maaf dengan sopan bahwa pos pintu utama tidak boleh ditinggalkan, lalu segera menghubungi resepsionis/rekan bantuan untuk mengantar tamu',
              'Menolak singkat tanpa memberi solusi',
              'Menyuruh tamu membawa sendiri sambil menunjuk lift',
            ],
            optionWeights: [1, 4, 2, 1],
          },
        ],
      },
    ],
  },

  DRIVER: {
    jobFamily: 'DRIVER',
    label: 'Baterai Psikotes Pengemudi (Driver Operasional & Logistik)',
    targetPositions: 'Driver Operasional, Driver Direksi, Driver Logistik (SIM A / B1 / B2)',
    focusSummary:
      'Mengukur ketelitian visual & rambu, konsentrasi berkelanjutan, kontrol emosi di jalan raya, kepatuhan keselamatan berkendara, dan tanggung jawab aset kendaraan.',
    cutoffScore: 70,
    criticalAspects: ['Kontrol Diri & Kepatuhan Safety', 'Defensive Driving & Darurat'],
    subtests: [
      {
        id: 'drv-sub-1',
        code: 'SUB-01',
        title: 'Ketelitian Visual & Rute Logistik',
        aspect: 'Ketelitian Visual & Rute',
        durationSec: 240,
        instruction:
          'Periksa kecocokan kode resi, nomor polisi, dan perhitungan waktu tempuh dengan teliti.',
        questions: [
          {
            id: 'drv-1-1',
            aspect: 'Ketelitian Visual & Rute',
            type: 'objective',
            prompt:
              'Bandingkan kode surat jalan: [ SJ-LOG-2026-88419 ] dengan [ SJ-LOG-2026-88491 ]. Apakah kedua kode sama?',
            options: [
              'Sama persis',
              'Berbeda pada dua angka terakhir (19 vs 91)',
              'Berbeda pada tahun',
              'Berbeda pada kode wilayah',
            ],
            correctIndex: 1,
          },
          {
            id: 'drv-1-2',
            aspect: 'Ketelitian Visual & Rute',
            type: 'objective',
            prompt:
              'Jarak tujuan 180 km ditempuh dengan kecepatan rata-rata 60 km/jam ditambah istirahat 30 menit. Jika berangkat pukul 07.15, pukul berapa tiba di tujuan?',
            options: ['10.15', '10.45', '11.00', '10.30'],
            correctIndex: 1,
          },
          {
            id: 'drv-1-3',
            aspect: 'Ketelitian Visual & Rute',
            type: 'objective',
            prompt:
              'Odometer awal 142.680 km dan odometer akhir perjalanan 142.915 km. Berapa jarak tempuh perjalanan tersebut?',
            options: ['225 km', '235 km', '245 km', '335 km'],
            correctIndex: 1,
          },
          {
            id: 'drv-1-4',
            aspect: 'Ketelitian Visual & Rute',
            type: 'objective',
            prompt:
              'Manakah pelat nomor yang BERBEDA dari kelompok berikut: [ B-2419-UZY ], [ B-2419-UZY ], [ B-2491-UZY ], [ B-2419-UZY ]?',
            options: [
              'Pertama',
              'Kedua',
              'Ketiga (B-2491-UZY)',
              'Semua sama',
            ],
            correctIndex: 2,
          },
          {
            id: 'drv-1-5',
            aspect: 'Ketelitian Visual & Rute',
            type: 'objective',
            prompt:
              'Konsumsi BBM kendaraan adalah 1 liter untuk 12 km. Untuk menempuh jarak 300 km pulang-pergi, minimal berapa liter BBM yang dibutuhkan?',
            options: ['20 liter', '25 liter', '30 liter', '22 liter'],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'drv-sub-2',
        code: 'SUB-02',
        title: 'Inventori Kontrol Diri & Tanggung Jawab Aset',
        aspect: 'Kontrol Diri & Kepatuhan Safety',
        durationSec: 270,
        instruction:
          'Pilih sikap kerja yang paling sesuai dengan kebiasaan berkendara profesional Anda.',
        questions: [
          {
            id: 'drv-2-1',
            aspect: 'Kontrol Diri & Kepatuhan Safety',
            type: 'sjt',
            prompt:
              'Pengemudi lain memotong jalur Anda secara tiba-tiba di kemacetan dan nyaris menyenggol bemper. Reaksi pertama Anda:',
            options: [
              'Mengejar dan membalas memotong jalurnya agar ia jera',
              'Menarik napas, menjaga jarak aman, tidak terpancing emosi, dan tetap fokus pada keselamatan penumpang/muatan',
              'Membunyikan klakson panjang terus-menerus sambil membuka kaca',
              'Berhenti di tengah jalan untuk beradu argumen',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'drv-2-2',
            aspect: 'Kontrol Diri & Kepatuhan Safety',
            type: 'sjt',
            prompt:
              'Saat melakukan pengecekan harian (P2H) sebelum berangkat, Anda melihat alur ban depan kanan sudah menipis mendekati batas aman, namun jadwal antar sudah mepet. Tindakan Anda:',
            options: [
              'Tetap jalan saja karena hanya perjalanan dalam kota',
              'Segera melaporkan kondisi ban kepada koordinator operasional/pool untuk penggantian sebelum beroperasi demi keselamatan',
              'Mengurangi tekanan angin ban agar tidak terasa licin',
              'Menunggu ban bocor baru melapor',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'drv-2-3',
            aspect: 'Kontrol Diri & Kepatuhan Safety',
            type: 'sjt',
            prompt:
              'Ponsel pribadi Anda berdering berulang kali saat sedang mengemudi di jalan tol dengan kecepatan 80 km/jam. Sikap Anda:',
            options: [
              'Mengangkat telepon dengan satu tangan sambil tetap menyetir',
              'Membalas pesan singkat saat jalan lurus',
              'Mengabaikan panggilan hingga dapat menepi di rest area / tempat aman',
              'Meminta penumpang mengangkat telepon pribadi Anda',
            ],
            optionWeights: [1, 1, 4, 2],
          },
          {
            id: 'drv-2-4',
            aspect: 'Kontrol Diri & Kepatuhan Safety',
            type: 'sjt',
            prompt:
              'Sisa uang tol dan BBM dari perjalanan dinas tersisa Rp 45.000. Bagaimana pengelolaan Anda?',
            options: [
              'Menganggapnya sebagai uang lelah karena tidak ada yang tahu',
              'Menyerahkan seluruh bukti struk dan mengembalikan sisa dana secara transparan ke bagian administrasi/kasir',
              'Menyimpannya untuk dipakai keperluan pribadi dulu',
              'Membuang struk agar terlihat pas',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'drv-2-5',
            aspect: 'Kontrol Diri & Kepatuhan Safety',
            type: 'sjt',
            prompt:
              'Anda mulai merasakan kantuk berat saat mengemudi jarak jauh di malam hari. Tindakan paling bertanggung jawab adalah:',
            options: [
              'Menambah kecepatan agar cepat sampai tujuan',
              'Menepi di lokasi aman/rest area, melapor singkat ke koordinator, dan tidur sejenak (power nap 15-20 menit) sebelum melanjutkan perjalanan',
              'Menyalakan musik keras sambil tetap memaksakan menyetir',
              'Membuka jendela lebar-lebar dan terus melaju',
            ],
            optionWeights: [1, 4, 2, 2],
          },
        ],
      },
      {
        id: 'drv-sub-3',
        code: 'SUB-03',
        title: 'Situational Judgment Test (SJT) Defensive Driving & Darurat',
        aspect: 'Defensive Driving & Darurat',
        durationSec: 270,
        instruction:
          'Pilih prosedur keselamatan berkendara (defensive driving) yang paling tepat.',
        questions: [
          {
            id: 'drv-3-1',
            aspect: 'Defensive Driving & Darurat',
            type: 'sjt',
            prompt:
              'Saat hujan lebat turun di jalan tol sehingga jarak pandang berkurang drastis, langkah defensive driving yang benar adalah:',
            options: [
              'Menyalakan lampu hazard terus-menerus sambil melaju kencang',
              'Menyalakan lampu utama (low beam), menurunkan kecepatan, menambah jarak aman dua kali lipat, dan tidak menyalakan hazard kecuali berhenti darurat',
              'Mengikuti tepat di belakang bus besar dengan jarak dekat',
              'Berhenti mendadak di lajur kanan',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'drv-3-2',
            aspect: 'Defensive Driving & Darurat',
            type: 'sjt',
            prompt:
              'Tiba-tiba ban depan kendaraan pecah saat melaju di jalan raya. Apa tindakan paling tepat?',
            options: [
              'Menginjak rem sekuat tenaga dan membanting setir ke bahu jalan',
              'Memegang kemudi kuat-kuat tetap lurus, melepas pedal gas perlahan (engine brake), tidak mengerem mendadak hingga kecepatan turun, lalu menepi aman',
              'Menarik rem tangan secara spontan',
              'Mematikan kontak mesin seketika',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'drv-3-3',
            aspect: 'Defensive Driving & Darurat',
            type: 'sjt',
            prompt:
              'User klien meminta Anda menerobos jalur busway atau melawan arah agar tidak terlambat menghadiri rapat penting. Sikap Anda:',
            options: [
              'Langsung mengikuti perintah karena klien adalah raja',
              'Menolak dengan sopan sambil menjelaskan risiko keselamatan dan pelanggaran hukum, serta segera mencarikan rute alternatif tercepat yang legal',
              'Menggerutu sepanjang jalan sambil tetap menerobos',
              'Menurunkan klien di pinggir jalan',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'drv-3-4',
            aspect: 'Defensive Driving & Darurat',
            type: 'sjt',
            prompt:
              'Kendaraan mengalami mogok di bahu jalan tol. Urutan pengamanan yang wajib dilakukan:',
            options: [
              'Duduk menunggu di dalam mobil tanpa menyalakan lampu',
              'Menyalakan lampu hazard, memasang segitiga pengaman minimal 30-50 meter di belakang kendaraan, memastikan penumpang berada di balik pagar pembatas (guardrail), lalu menghubungi petugas tol & kantor',
              'Berdiri di tengah lajur untuk meminta bantuan pengendara lain',
              'Meninggalkan mobil terkunci dan pulang naik angkutan umum',
            ],
            optionWeights: [1, 4, 1, 1],
          },
        ],
      },
    ],
  },

  CLEANING: {
    jobFamily: 'CLEANING',
    label: 'Baterai Psikotes Facility Care (Cleaning Service & Housekeeping)',
    targetPositions: 'Cleaning Service, Housekeeping, Office Boy/Girl, Gardener',
    focusSummary:
      'Mengukur ketekunan & ketelitian kebersihan, kejujuran bekerja di area privat klien, kepatuhan penggunaan chemical/K3, dan sikap pelayanan.',
    cutoffScore: 68,
    criticalAspects: ['Kejujuran & Etos Kerja', 'Pelayanan & Kepatuhan K3'],
    subtests: [
      {
        id: 'cln-sub-1',
        code: 'SUB-01',
        title: 'Ketelitian Instruksi & Takaran Kerja',
        aspect: 'Ketekunan & Ketelitian',
        durationSec: 240,
        instruction:
          'Baca takaran cairan pembersih dan jadwal kebersihan berikut dengan teliti.',
        questions: [
          {
            id: 'cln-1-1',
            aspect: 'Ketekunan & Ketelitian',
            type: 'objective',
            prompt:
              'Aturan pencampuran cairan pembersih lantai: 50 ml cairan untuk 5 liter air. Jika Anda menggunakan ember berisi 10 liter air, berapa ml cairan yang dibutuhkan?',
            options: ['50 ml', '75 ml', '100 ml', '150 ml'],
            correctIndex: 2,
          },
          {
            id: 'cln-1-2',
            aspect: 'Ketekunan & Ketelitian',
            type: 'objective',
            prompt:
              'Kode warna kain lap standar: Merah untuk toilet/kloset, Kuning untuk wastafel, Biru untuk kaca/meja kerja. Untuk membersihkan meja rapat direksi, kain warna apa yang digunakan?',
            options: ['Merah', 'Kuning', 'Biru', 'Boleh warna apa saja asal bersih'],
            correctIndex: 2,
          },
          {
            id: 'cln-1-3',
            aspect: 'Ketekunan & Ketelitian',
            type: 'objective',
            prompt:
              'Pembersihan toilet wajib dicek setiap 1 jam sekali mulai pukul 07.00 hingga 15.00. Berapa kali total pengecekan dilakukan?',
            options: ['7 kali', '8 kali', '9 kali', '10 kali'],
            correctIndex: 2,
          },
          {
            id: 'cln-1-4',
            aspect: 'Ketekunan & Ketelitian',
            type: 'objective',
            prompt:
              'Bandingkan kode ruangan berikut: [ LT3-R.MEETING-B ] dengan [ LT3-R.MEETING-B ]. Apakah sama?',
            options: [
              'Sama persis',
              'Berbeda nomor lantai',
              'Berbeda kode huruf akhir',
              'Berbeda tanda baca',
            ],
            correctIndex: 0,
          },
          {
            id: 'cln-1-5',
            aspect: 'Ketekunan & Ketelitian',
            type: 'objective',
            prompt:
              'Urutan pembersihan ruangan yang paling efektif agar kotoran tidak jatuh mengotori bagian yang sudah bersih adalah:',
            options: [
              'Mengepel lantai dulu baru membersihkan langit-langit dan meja',
              'Membersihkan debu bagian atas (langit-langit/lemari), lalu meja/kaca, menyapu, dan terakhir mengepel lantai',
              'Langsung mengepel lantai tanpa menyapu',
              'Membersihkan kaca setelah mengepel',
            ],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'cln-sub-2',
        code: 'SUB-02',
        title: 'Inventori Kejujuran & Etos Kerja Area Klien',
        aspect: 'Kejujuran & Etos Kerja',
        durationSec: 270,
        instruction:
          'Pilih tindakan yang paling mencerminkan kejujuran dan tanggung jawab kerja Anda.',
        questions: [
          {
            id: 'cln-2-1',
            aspect: 'Kejujuran & Etos Kerja',
            type: 'sjt',
            prompt:
              'Saat membersihkan ruang rapat setelah jam kantor, Anda menemukan sebuah jam tangan mewah tertinggal di atas meja. Tidak ada CCTV di dalam ruangan tersebut. Sikap Anda:',
            options: [
              'Menyimpannya di saku untuk dibawa pulang',
              'Segera melaporkan dan menyerahkan jam tangan tersebut kepada Team Leader / Security gedung untuk dicatat sebagai barang temuan',
              'Membiarkannya di meja sampai besok pagi',
              'Menawarkannya kepada teman sesama petugas',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'cln-2-2',
            aspect: 'Kejujuran & Etos Kerja',
            type: 'sjt',
            prompt:
              'Pengawas sedang tidak berada di lokasi hari ini. Bagaimana cara Anda menjalankan checklist kebersihan harian?',
            options: [
              'Membersihkan bagian yang terlihat saja agar cepat selesai',
              'Tetap membersihkan seluruh titik termasuk sudut tersembunyi sesuai checklist standar kualitas',
              'Mengisi checklist penuh meski beberapa ruangan belum dikerjakan',
              'Beristirahat lebih lama di gudang peralatan',
            ],
            optionWeights: [2, 4, 1, 1],
          },
          {
            id: 'cln-2-3',
            aspect: 'Kejujuran & Etos Kerja',
            type: 'sjt',
            prompt:
              'Anda melihat berkas dokumen rahasia perusahaan klien terbuka di atas meja saat sedang mengelap meja. Tindakan Anda:',
            options: [
              'Membaca isinya karena penasaran',
              'Memotret dokumen tersebut untuk dikirim ke teman',
              'Tidak membaca isi dokumen, membersihkan area sekitar meja dengan hati-hati tanpa menggeser susunan berkas',
              'Membuang kertas yang terlihat seperti coretan ke tempat sampah',
            ],
            optionWeights: [1, 1, 4, 1],
          },
          {
            id: 'cln-2-4',
            aspect: 'Kejujuran & Etos Kerja',
            type: 'sjt',
            prompt:
              'Karyawan klien menegur Anda karena lantai koridor masih terasa sedikit licin setelah dipel. Respons Anda:',
            options: [
              'Mengucapkan terima kasih atas masukannya, meminta maaf dengan sopan, dan segera mengeringkan ulang area tersebut dengan mop kering',
              'Membela diri bahwa memang baru saja dipel',
              'Menunjukkan wajah kesal dan pergi',
              'Mengabaikan teguran tersebut',
            ],
            optionWeights: [4, 2, 1, 1],
          },
        ],
      },
      {
        id: 'cln-sub-3',
        code: 'SUB-03',
        title: 'Situational Judgment Test (SJT) Pelayanan & K3',
        aspect: 'Pelayanan & Kepatuhan K3',
        durationSec: 240,
        instruction:
          'Pilih prosedur keselamatan kerja dan pelayanan area publik yang paling tepat.',
        questions: [
          {
            id: 'cln-3-1',
            aspect: 'Pelayanan & Kepatuhan K3',
            type: 'sjt',
            prompt:
              'Sebelum dan selama mengepel lantai lobi utama yang ramai dilalui karyawan, perlengkapan keselamatan apa yang wajib dipasang?',
            options: [
              'Tidak perlu tanda apa-apa agar lobi tetap rapi',
              'Memasang papan peringatan kuning "Awas Lantai Licin / Wet Floor" di kedua sisi area dan mengepel bertahap per setengah jalur',
              'Menutup seluruh pintu masuk lobi dengan kursi',
              'Mengepel dengan air yang sangat banyak agar cepat bersih',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'cln-3-2',
            aspect: 'Pelayanan & Kepatuhan K3',
            type: 'sjt',
            prompt:
              'Cairan pembersih kerak kamar mandi habis, dan seorang rekan menyarankan mencampur pemutih (bleach) dengan pembersih asam kuat agar lebih ampuh. Tindakan Anda:',
            options: [
              'Mencampurnya langsung di ember tertutup',
              'Menolak tegas karena pencampuran bahan kimia berbeda menghasilkan gas beracun berbahaya, lalu melapor ke Leader untuk permintaan stok chemical standar',
              'Mencoba sedikit dulu di toilet',
              'Menggunakan sabun cuci piring untuk kerak berat',
            ],
            optionWeights: [1, 4, 1, 2],
          },
          {
            id: 'cln-3-3',
            aspect: 'Pelayanan & Kepatuhan K3',
            type: 'sjt',
            prompt:
              'Tumpahan kopi terjadi di karpet ruang tunggu tamu tepat 5 menit sebelum tamu VIP datang. Langkah tercepat dan paling tepat:',
            options: [
              'Menyiram karpet dengan air sabun banyak',
              'Segera menepuk-nepuk (blotting) cairan dengan kain kering penyerap, menggunakan spotter pembersih karpet sesuai SOP, dan mengeringkannya agar tidak berbekas',
              'Menutup noda dengan keset kaki',
              'Menunggu jadwal pembersihan sore hari',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'cln-3-4',
            aspect: 'Pelayanan & Kepatuhan K3',
            type: 'sjt',
            prompt:
              'Rekan satu tim sakit mendadak sehingga area pantry dan ruang rapat belum sempat dibersihkan padahal area Anda sudah selesai. Sikap Anda:',
            options: [
              'Diam saja karena itu bukan area tanggung jawab saya',
              'Berinisiatif membantu membersihkan area rekan tersebut setelah berkoordinasi dengan Team Leader',
              'Mengeluh di depan karyawan klien',
              'Pulang lebih awal',
            ],
            optionWeights: [1, 4, 1, 1],
          },
        ],
      },
    ],
  },

  ADMIN_STAFF: {
    jobFamily: 'ADMIN_STAFF',
    label: 'Baterai Psikotes Supervisi & Administrasi (Korlap / Admin / Staf)',
    targetPositions: 'Koordinator Lapangan (Korlap), Admin Operasional, Staf HR, Supervisor',
    focusSummary:
      'Mengukur penalaran analitis & numerik, ketelitian administrasi, kepemimpinan lapangan, integritas data, dan komunikasi dengan user klien.',
    cutoffScore: 74,
    criticalAspects: ['Penalaran Analitis & Numerik', 'Supervisi & Komunikasi Klien'],
    subtests: [
      {
        id: 'adm-sub-1',
        code: 'SUB-01',
        title: 'Penalaran Logis & Numerik Operasional',
        aspect: 'Penalaran Analitis & Numerik',
        durationSec: 360,
        instruction:
          'Hitung dan analisis permasalahan man-power, lembur, dan logika operasional berikut.',
        questions: [
          {
            id: 'adm-1-1',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Sebuah site klien membutuhkan 12 titik jaga 24 jam yang dibagi menjadi 3 shift (masing-masing 8 jam). Jika rasio personel cadangan (relief/off) adalah 1:6 dari total kebutuhan shift harian, berapa total personel yang harus disiapkan?',
            options: ['36 personel', '40 personel', '42 personel', '44 personel'],
            correctIndex: 2,
          },
          {
            id: 'adm-1-2',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Tingkat kehadiran personel bulan lalu tercatat 96% dari total 500 hari kerja wajib. Berapa total hari ketidakhadiran yang terjadi?',
            options: ['15 hari', '20 hari', '25 hari', '40 hari'],
            correctIndex: 1,
          },
          {
            id: 'adm-1-3',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Lanjutkan deret berikut: 3, 7, 15, 31, 63, ...',
            options: ['95', '115', '127', '131'],
            correctIndex: 2,
          },
          {
            id: 'adm-1-4',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Jika seluruh PKWT kontrak baru harus ditandatangani minimal 2 hari sebelum tanggal mulai kerja (TMT), dan TMT jatuh pada hari Senin tanggal 10, kapan batas paling lambat penandatanganan PKWT?',
            options: [
              'Sabtu tanggal 8',
              'Minggu tanggal 9',
              'Senin tanggal 10 pagi',
              'Jumat tanggal 7',
            ],
            correctIndex: 0,
          },
          {
            id: 'adm-1-5',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Anggaran seragam bulan ini Rp 18.000.000 untuk 45 personel baru. Jika harga 1 paket seragam naik 10% dari Rp 400.000 menjadi Rp 440.000, berapa kekurangan anggaran untuk 45 personel tersebut?',
            options: [
              'Rp 1.500.000',
              'Rp 1.800.000',
              'Rp 2.000.000',
              'Rp 2.250.000',
            ],
            correctIndex: 1,
          },
          {
            id: 'adm-1-6',
            aspect: 'Penalaran Analitis & Numerik',
            type: 'objective',
            prompt:
              'Tidak ada karyawan dengan masa berlaku KTA kedaluwarsa yang boleh di-plotting ke site perbankan. Budi memiliki KTA berlaku hingga Desember 2027, sedangkan Anton masa berlaku KTA-nya habis bulan lalu. Kesimpulan yang valid:',
            options: [
              'Anton boleh di-plotting asalkan didampingi Budi',
              'Anton tidak boleh di-plotting ke site perbankan sebelum perpanjangan KTA selesai diproses',
              'Budi dan Anton sama-sama tidak memenuhi syarat',
              'KTA tidak diperlukan untuk site perbankan',
            ],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'adm-sub-2',
        code: 'SUB-02',
        title: 'Ketelitian Administrasi & Audit Data',
        aspect: 'Ketelitian Administrasi',
        durationSec: 270,
        instruction:
          'Periksa keakuratan data rekening, NIK, dan nomor kontrak pada soal berikut.',
        questions: [
          {
            id: 'adm-2-1',
            aspect: 'Ketelitian Administrasi',
            type: 'objective',
            prompt:
              'Periksa kesesuaian nomor rekening penggajian: [ 1290011847523 ] vs [ 1290011845723 ]. Apakah sama?',
            options: [
              'Sama persis',
              'Berbeda pada digit ke-10 dan ke-11 (75 vs 57)',
              'Berbeda pada 3 digit pertama',
              'Jumlah digit berbeda',
            ],
            correctIndex: 1,
          },
          {
            id: 'adm-2-2',
            aspect: 'Ketelitian Administrasi',
            type: 'objective',
            prompt:
              'Manakah format nomor kontrak PKWT yang tidak sesuai pola [ BII/PKWT/XII/2026/0142 ]?',
            options: [
              'BII/PKWT/XII/2026/0143',
              'BII/PKWT/XI/2026/0144',
              'BII/PKWT/XII/2026-0145',
              'BII/PKWT/XII/2026/0146',
            ],
            correctIndex: 2,
          },
          {
            id: 'adm-2-3',
            aspect: 'Ketelitian Administrasi',
            type: 'objective',
            prompt:
              'Dalam rekap absensi, 18 personel masuk penuh 26 hari, 2 personel masuk 24 hari, dan 1 personel masuk 20 hari. Berapa total hari kerja seluruh personel tersebut?',
            options: ['532 hari', '536 hari', '540 hari', '528 hari'],
            correctIndex: 1,
          },
          {
            id: 'adm-2-4',
            aspect: 'Ketelitian Administrasi',
            type: 'objective',
            prompt:
              'Urutkan kode cabang berikut secara alfabetis yang benar: [JKT-02], [BKS-01], [DPK-01], [BDG-03].',
            options: [
              'BDG-03, BKS-01, DPK-01, JKT-02',
              'BKS-01, BDG-03, DPK-01, JKT-02',
              'BDG-03, DPK-01, BKS-01, JKT-02',
              'JKT-02, DPK-01, BKS-01, BDG-03',
            ],
            correctIndex: 0,
          },
          {
            id: 'adm-2-5',
            aspect: 'Ketelitian Administrasi',
            type: 'objective',
            prompt:
              'Tanggal lahir pada KTP tercantum 14-08-1992. Pada bulan Desember 2026, berapa usia tepat kandidat tersebut?',
            options: ['33 tahun', '34 tahun', '35 tahun', '32 tahun'],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'adm-sub-3',
        code: 'SUB-03',
        title: 'Gaya Kerja, Integritas & Kepemimpinan',
        aspect: 'Gaya Kerja & Integritas',
        durationSec: 300,
        instruction:
          'Pilih pendekatan manajerial dan etika kerja yang paling sesuai dengan prinsip Anda.',
        questions: [
          {
            id: 'adm-3-1',
            aspect: 'Gaya Kerja & Integritas',
            type: 'sjt',
            prompt:
              'Anda menemukan bahwa seorang rekan koordinator memanipulasi data absensi anggota di lapangan agar terlihat penuh demi menghindari penalti klien. Tindakan Anda:',
            options: [
              'Menutup mata karena demi menyelamatkan nama baik tim',
              'Mengingatkan rekan tersebut bahwa manipulasi data melanggar integritas perusahaan, serta melaporkan fakta sebenarnya dan menyiapkan solusi backup personel resmi kepada atasan',
              'Ikut mengubah data agar laporan seragam',
              'Menyebarkannya ke grup lain',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'adm-3-2',
            aspect: 'Gaya Kerja & Integritas',
            type: 'sjt',
            prompt:
              'Menjelang batas akhir pengiriman invoice dan rekap payroll bulanan, terdapat 3 site yang belum mengirimkan lembar absensi tervalidasi. Apa langkah Anda?',
            options: [
              'Menunggu sampai mereka mengirim sendiri minggu depan',
              'Menghubungi langsung PIC/Danru masing-masing site dengan tenggat waktu jelas, memverifikasi bukti presensi digital/logbook sementara, dan mengeskalasi kendala ke Manajer Operasional',
              'Menghitung seluruh personel masuk penuh tanpa bukti',
              'Menunda seluruh proses payroll cabang lain',
            ],
            optionWeights: [1, 4, 1, 2],
          },
          {
            id: 'adm-3-3',
            aspect: 'Gaya Kerja & Integritas',
            type: 'sjt',
            prompt:
              'Anggota lapangan mengeluhkan keterlambatan pembagian seragam baru dengan nada emosional. Bagaimana Anda menyikapinya?',
            options: [
              'Memarahi anggota karena dianggap tidak sabar',
              'Mendengarkan keluhan dengan empati, menjelaskan jadwal distribusi logistik yang pasti beserta solusi sementara, dan memastikan komitmen terpenuhi',
              'Menyalahkan bagian pengadaan di depan anggota',
              'Mengabaikan pesan anggota tersebut',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'adm-3-4',
            aspect: 'Gaya Kerja & Integritas',
            type: 'sjt',
            prompt:
              'Anda diminta menangani 4 pekerjaan mendesak secara bersamaan oleh pimpinan cabang dan user klien. Cara kerja Anda:',
            options: [
              'Mengerjakan semuanya setengah-setengah secara acak',
              'Memetakan skala prioritas berdasarkan urgensi dan tenggat waktu, mengomunikasikan estimasi penyelesaian kepada pimpinan, lalu mengeksekusi secara sistematis',
              'Menolak sebagian tugas tanpa penjelasan',
              'Lembur tanpa rencana hingga kelelahan',
            ],
            optionWeights: [1, 4, 1, 2],
          },
        ],
      },
      {
        id: 'adm-sub-4',
        code: 'SUB-04',
        title: 'Situational Judgment Test (SJT) Supervisi & Klien',
        aspect: 'Supervisi & Komunikasi Klien',
        durationSec: 300,
        instruction:
          'Pilih keputusan terbaik dalam menjaga kepuasan user klien dan kedisiplinan tenaga kerja.',
        questions: [
          {
            id: 'adm-4-1',
            aspect: 'Supervisi & Komunikasi Klien',
            type: 'sjt',
            prompt:
              'HRD perusahaan klien menelepon dengan nada kecewa karena satu pos jaga kosong selama 45 menit akibat personel shift pagi sakit mendadak. Tindakan Anda:',
            options: [
              'Beralasan bahwa kemacetan tidak bisa diprediksi',
              'Meminta maaf secara profesional, segera mengerahkan personel cadangan (relief) terdekat ke lokasi dalam waktu terukur, dan mengirimkan laporan tindak lanjut tertulis kepada klien',
              'Menyalahkan personel yang sakit di hadapan klien',
              'Meminta klien memaklumi karena hanya kosong sebentar',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'adm-4-2',
            aspect: 'Supervisi & Komunikasi Klien',
            type: 'sjt',
            prompt:
              'Klien meminta penambahan 5 personel Satpam secara mendadak untuk acara besok pagi, padahal belum ada addendum kontrak resmi. Langkah paling tepat:',
            options: [
              'Menolak langsung karena belum ada kontrak',
              'Merespons sigap menyiapkan kandidat siap tugas (READY) sambil berkoordinasi dengan Manajer Operasional/Direksi untuk menerbitkan Surat Konfirmasi / Berita Acara Penambahan Kuota sementara sebelum acara dimulai',
              'Mengirim personel tanpa pencatatan apa pun',
              'Menjanjikan akan dikirim minggu depan',
            ],
            optionWeights: [2, 4, 1, 1],
          },
          {
            id: 'adm-4-3',
            aspect: 'Supervisi & Komunikasi Klien',
            type: 'sjt',
            prompt:
              'Saat inspeksi mendadak (sidak) ke site klien, Anda mendapati dua personel bersikap kurang rapi dan tidak memakai atribut lengkap. Tindakan pembinaan Anda:',
            options: [
              'Memarahi mereka di depan karyawan dan tamu klien',
              'Menegur dan membenahi penampilan mereka secara tertutup dengan tegas, mencatat dalam berita acara pembinaan, dan melakukan pengecekan ulang pada shift berikutnya',
              'Membiarkan saja selama klien tidak komplain',
              'Langsung memecat di tempat tanpa prosedur',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'adm-4-4',
            aspect: 'Supervisi & Komunikasi Klien',
            type: 'sjt',
            prompt:
              'Bagaimana cara paling efektif mencegah terjadinya kekosongan personel pada pergantian shift di seluruh area kelolaan Anda?',
            options: [
              'Mengandalkan laporan jika ada masalah saja',
              'Menerapkan wajib lapor serah terima shift (foto/absensi real-time) 30 menit sebelum pergantian jam kerja serta menyiapkan daftar personel relief siaga per wilayah',
              'Menghubungi anggota satu per satu setiap malam secara manual',
              'Memotong gaji besar tanpa sosialisasi',
            ],
            optionWeights: [1, 4, 2, 1],
          },
        ],
      },
    ],
  },

  GENERAL: {
    jobFamily: 'GENERAL',
    label: 'Baterai Psikotes Standar Operasional (Umum)',
    targetPositions: 'Seluruh Posisi Operasional & Tenaga Kerja Umum',
    focusSummary:
      'Mengukur ketelitian kerja, daya tangkap instruksi, integritas pribadi, kerja sama tim, dan kedisiplinan operasional.',
    cutoffScore: 70,
    criticalAspects: ['Integritas & Etos Kerja', 'Pemecahan Masalah Operasional'],
    subtests: [
      {
        id: 'gen-sub-1',
        code: 'SUB-01',
        title: 'Ketelitian & Daya Tangkap Instruksi',
        aspect: 'Ketelitian & Daya Tangkap',
        durationSec: 240,
        instruction:
          'Kerjakan soal ketelitian kode dan pemahaman instruksi berikut dengan cermat.',
        questions: [
          {
            id: 'gen-1-1',
            aspect: 'Ketelitian & Daya Tangkap',
            type: 'objective',
            prompt:
              'Bandingkan kode berkas: [ ID-BII-2026-0794 ] dengan [ ID-BII-2026-0749 ]. Apakah kedua kode sama?',
            options: [
              'Sama persis',
              'Berbeda pada dua angka terakhir (94 vs 49)',
              'Berbeda pada kode perusahaan',
              'Berbeda pada tahun',
            ],
            correctIndex: 1,
          },
          {
            id: 'gen-1-2',
            aspect: 'Ketelitian & Daya Tangkap',
            type: 'objective',
            prompt:
              'Shift kerja dimulai pukul 08.00 dan berakhir pukul 17.00 dengan waktu istirahat 60 menit. Berapa jam efektif kerja dalam sehari?',
            options: ['7 jam', '8 jam', '9 jam', '8,5 jam'],
            correctIndex: 1,
          },
          {
            id: 'gen-1-3',
            aspect: 'Ketelitian & Daya Tangkap',
            type: 'objective',
            prompt:
              'Lanjutkan deret angka berikut: 5, 10, 20, 40, ...',
            options: ['60', '70', '80', '100'],
            correctIndex: 2,
          },
          {
            id: 'gen-1-4',
            aspect: 'Ketelitian & Daya Tangkap',
            type: 'objective',
            prompt:
              'Semua tenaga kerja penempatan wajib menggunakan tanda pengenal (ID Card) selama berada di area kerja klien. Rina adalah tenaga kerja penempatan yang sedang bertugas di lobi. Maka:',
            options: [
              'Rina boleh melepas ID Card saat istirahat di lobi',
              'Rina wajib mengenakan ID Card selama berada di area kerja klien',
              'ID Card hanya wajib dipakai oleh pimpinan',
              'Rina cukup membawa KTP',
            ],
            correctIndex: 1,
          },
          {
            id: 'gen-1-5',
            aspect: 'Ketelitian & Daya Tangkap',
            type: 'objective',
            prompt:
              'Dalam sebuah gudang terdapat 120 dus barang. Sebanyak 35 dus dikirim pagi hari dan 45 dus dikirim siang hari. Berapa sisa dus di gudang?',
            options: ['30 dus', '40 dus', '45 dus', '50 dus'],
            correctIndex: 1,
          },
        ],
      },
      {
        id: 'gen-sub-2',
        code: 'SUB-02',
        title: 'Inventori Integritas & Etos Kerja',
        aspect: 'Integritas & Etos Kerja',
        durationSec: 270,
        instruction:
          'Pilih sikap yang paling mencerminkan integritas dan kedisiplinan kerja Anda.',
        questions: [
          {
            id: 'gen-2-1',
            aspect: 'Integritas & Etos Kerja',
            type: 'sjt',
            prompt:
              'Anda menemukan barang milik karyawan klien tertinggal di area kerja yang sepi. Tindakan Anda:',
            options: [
              'Menyimpannya di tas pribadi sampai ada yang mencari',
              'Segera melaporkan dan menyerahkannya kepada atasan/pos pengamanan dengan pencatatan resmi',
              'Membiarkannya saja di tempat',
              'Membawanya pulang karena dianggap tidak bertuan',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'gen-2-2',
            aspect: 'Integritas & Etos Kerja',
            type: 'sjt',
            prompt:
              'Anda melakukan kesalahan kecil dalam pencatatan laporan harian yang belum diketahui atasan. Sikap Anda:',
            options: [
              'Segera mengakui dan memperbaiki data tersebut serta melaporkannya kepada atasan',
              'Menutupinya agar penilaian kinerja tetap bagus',
              'Menyalahkan rekan kerja lain',
              'Membiarkannya berharap tidak diperiksa',
            ],
            optionWeights: [4, 1, 1, 1],
          },
          {
            id: 'gen-2-3',
            aspect: 'Integritas & Etos Kerja',
            type: 'sjt',
            prompt:
              'Pagi hari turun hujan deras sehingga perjalanan menuju lokasi kerja macet total. Apa tindakan Anda?',
            options: [
              'Memutuskan tidak masuk tanpa kabar',
              'Berangkat lebih awal/mencari jalur alternatif sambil segera mengabari koordinator posisi dan estimasi waktu tiba',
              'Datang terlambat tanpa memberi penjelasan',
              'Menitip absen kepada teman',
            ],
            optionWeights: [1, 4, 2, 1],
          },
          {
            id: 'gen-2-4',
            aspect: 'Integritas & Etos Kerja',
            type: 'sjt',
            prompt:
              'Rekan kerja mengajak Anda pulang 30 menit lebih awal karena pekerjaan hari itu dianggap sudah selesai. Sikap Anda:',
            options: [
              'Ikut pulang karena memang sudah tidak ada pekerjaan',
              'Menolak dengan baik dan tetap berada di area kerja hingga jam operasional selesai sambil mengecek ulang kerapian hasil kerja',
              'Pulang asal tidak terlihat CCTV',
              'Melaporkan rekan dengan nada mengejek',
            ],
            optionWeights: [1, 4, 1, 2],
          },
        ],
      },
      {
        id: 'gen-sub-3',
        code: 'SUB-03',
        title: 'Situational Judgment Test (SJT) Pemecahan Masalah Operasional',
        aspect: 'Pemecahan Masalah Operasional',
        durationSec: 270,
        instruction:
          'Pilih langkah penyelesaian masalah yang paling efektif dan profesional.',
        questions: [
          {
            id: 'gen-3-1',
            aspect: 'Pemecahan Masalah Operasional',
            type: 'sjt',
            prompt:
              'Anda menerima dua instruksi yang berbeda dari dua staf klien di lapangan. Langkah yang paling tepat adalah:',
            options: [
              'Mengerjakan salah satu tanpa bertanya lagi',
              'Mengonfirmasi secara sopan dan segera berkonsultasi dengan Koordinator Lapangan/Atasan langsung untuk kepastian prioritas SOP',
              'Tidak mengerjakan keduanya sampai mereka sepakat',
              'Berdebat dengan staf klien tersebut',
            ],
            optionWeights: [2, 4, 1, 1],
          },
          {
            id: 'gen-3-2',
            aspect: 'Pemecahan Masalah Operasional',
            type: 'sjt',
            prompt:
              'Peralatan kerja utama Anda mengalami kerusakan saat jam operasional sedang sibuk. Tindakan Anda:',
            options: [
              'Berhenti bekerja total menunggu teknisi datang',
              'Segera melaporkan kerusakan ke koordinator, mengamankan alat agar tidak membahayakan, dan menggunakan metode/alat cadangan agar pekerjaan tetap berjalan',
              'Memaksa memakai alat yang rusak',
              'Menyembunyikan alat tersebut',
            ],
            optionWeights: [2, 4, 1, 1],
          },
          {
            id: 'gen-3-3',
            aspect: 'Pemecahan Masalah Operasional',
            type: 'sjt',
            prompt:
              'Terjadi kesalahpahaman komunikasi antara Anda dan rekan satu tim yang menghambat koordinasi tugas. Cara Anda menyelesaikannya:',
            options: [
              'Mendiamkan rekan tersebut sepanjang minggu',
              'Mengajak berdiskusi secara tenang dan terbuka untuk menyamakan pemahaman tugas demi kelancaran tim',
              'Mengeluh kepada user klien',
              'Menyalahkan rekan di depan umum',
            ],
            optionWeights: [1, 4, 1, 1],
          },
          {
            id: 'gen-3-4',
            aspect: 'Pemecahan Masalah Operasional',
            type: 'sjt',
            prompt:
              'Seorang tamu klien terlihat kebingungan mencari ruang pertemuan di gedung tempat Anda bertugas. Sikap Anda:',
            options: [
              'Menunggu tamu bertanya terlebih dahulu',
              'Menyapa ramah, menanyakan keperluan dengan sopan, dan menunjukkan atau mengarahkan jalur menuju ruang pertemuan tersebut',
              'Menunjuk arah dengan jari tanpa berbicara',
              'Menyuruh tamu bertanya ke satpam di luar',
            ],
            optionWeights: [2, 4, 1, 1],
          },
        ],
      },
    ],
  },
};

export function getPsychotestBattery(jobFamily: JobFamilyKey): PsychotestBattery {
  return BATTERIES[jobFamily] || BATTERIES.GENERAL;
}

function toScale5(score: number): {
  scale5: 1 | 2 | 3 | 4 | 5;
  predicate: string;
} {
  if (score >= 86) return { scale5: 5, predicate: 'Unggul (Sangat Tinggi)' };
  if (score >= 74) return { scale5: 4, predicate: 'Sangat Baik' };
  if (score >= 62) return { scale5: 3, predicate: 'Baik (Memenuhi Standar)' };
  if (score >= 50) return { scale5: 2, predicate: 'Cukup (Perlu Pembinaan)' };
  return { scale5: 1, predicate: 'Kurang (Di Bawah Standar)' };
}

function buildAspectInterpretation(
  aspect: string,
  score: number,
  isCritical: boolean
): string {
  if (score >= 80) {
    return `Kandidat menunjukkan kapasitas ${aspect.toLowerCase()} pada kategori sangat baik hingga unggul. Mampu menerapkan standar kerja secara konsisten dan mandiri.`;
  }
  if (score >= 65) {
    return `Kandidat memiliki potensi ${aspect.toLowerCase()} yang memadai sesuai standar operasional jabatan dan dapat bekerja efektif dengan pengarahan rutin.`;
  }
  if (score >= 55) {
    return `Aspek ${aspect.toLowerCase()} berada pada ambang batas minimal; disarankan mendapatkan pendampingan intensif dan evaluasi berkala dari koordinator lapangan.`;
  }
  return `Aspek ${aspect.toLowerCase()} berada di bawah standar minimal jabatan${
    isCritical ? ' (aspek krusial)' : ''
  }, sehingga berisiko memengaruhi kepatuhan SOP dan kualitas kerja di lapangan.`;
}

export function evaluatePsychotestSubmission(
  battery: PsychotestBattery,
  answers: Record<string, number>,
  subtestTimeSpent: Record<string, number>,
  tabLeaveCount: number,
  disqualifiedReason?: string | null
): PsychotestEvaluationResult {
  const aspectBucket: Record<
    string,
    { earned: number; max: number }
  > = {};

  const subtestResults: SubtestResultItem[] = battery.subtests.map((sub) => {
    let subEarned = 0;
    let subMax = 0;
    let answeredCount = 0;

    for (const q of sub.questions) {
      if (!aspectBucket[q.aspect]) {
        aspectBucket[q.aspect] = { earned: 0, max: 0 };
      }

      const chosenIdx = answers[q.id];
      const hasAnswer =
        typeof chosenIdx === 'number' && chosenIdx >= 0 && chosenIdx <= 3;
      if (hasAnswer) answeredCount += 1;

      if (q.type === 'objective') {
        const maxPts = 4;
        const pts = hasAnswer && chosenIdx === q.correctIndex ? 4 : 0;
        subEarned += pts;
        subMax += maxPts;
        aspectBucket[q.aspect].earned += pts;
        aspectBucket[q.aspect].max += maxPts;
      } else {
        const weights = q.optionWeights || [1, 1, 1, 1];
        const maxPts = Math.max(...weights);
        const pts = hasAnswer ? Number(weights[chosenIdx] ?? 0) : 0;
        subEarned += pts;
        subMax += maxPts;
        aspectBucket[q.aspect].earned += pts;
        aspectBucket[q.aspect].max += maxPts;
      }
    }

    const subScore =
      subMax > 0 ? Math.round((subEarned / subMax) * 10000) / 100 : 0;

    return {
      subtestId: sub.id,
      code: sub.code,
      title: sub.title,
      aspect: sub.aspect,
      totalQuestions: sub.questions.length,
      answeredQuestions: answeredCount,
      score: subScore,
      durationSec: sub.durationSec,
      timeSpentSec: Math.min(
        sub.durationSec,
        Math.max(0, Number(subtestTimeSpent[sub.id] || 0))
      ),
    };
  });

  const aspectScores: Record<string, AspectScoreItem> = {};
  const aspectValues: number[] = [];
  let hasFailedCritical = false;
  let hasBorderlineAspect = false;

  for (const [aspectName, totals] of Object.entries(aspectBucket)) {
    const rawPct =
      totals.max > 0 ? Math.round((totals.earned / totals.max) * 10000) / 100 : 0;
    const isCritical = battery.criticalAspects.includes(aspectName);
    const minAspectCutoff = isCritical ? 62 : 55;
    const passedCutoff = rawPct >= minAspectCutoff;

    if (isCritical && rawPct < 60) {
      hasFailedCritical = true;
    }
    if (rawPct < minAspectCutoff) {
      hasBorderlineAspect = true;
    }

    const { scale5, predicate } = toScale5(rawPct);
    aspectScores[aspectName] = {
      aspect: aspectName,
      score: rawPct,
      scale5,
      predicate,
      interpretation: buildAspectInterpretation(aspectName, rawPct, isCritical),
      isCritical,
      passedCutoff,
    };
    aspectValues.push(rawPct);
  }

  const totalScore =
    aspectValues.length > 0
      ? Math.round(
          (aspectValues.reduce((acc, v) => acc + v, 0) / aspectValues.length) *
            100
        ) / 100
      : 0;

  if (disqualifiedReason || tabLeaveCount >= 2) {
    return {
      totalScore,
      recommendation: 'TIDAK DIREKOMENDASIKAN',
      status: 'DISQUALIFIED',
      aspectScores,
      subtestResults,
      narrativeSummary:
        'Sesi pemeriksaan psikologis dihentikan otomatis dan dinyatakan GUGUR karena peserta melanggar Pakta Integritas (meninggalkan halaman ujian melampaui batas toleransi).',
    };
  }

  let recommendation:
    | 'DIREKOMENDASIKAN'
    | 'DIPERTIMBANGKAN'
    | 'TIDAK DIREKOMENDASIKAN' = 'DIREKOMENDASIKAN';

  if (totalScore < 55 || hasFailedCritical) {
    recommendation = 'TIDAK DIREKOMENDASIKAN';
  } else if (totalScore < battery.cutoffScore || hasBorderlineAspect) {
    recommendation = 'DIPERTIMBANGKAN';
  }

  const narrativeSummary =
    recommendation === 'DIREKOMENDASIKAN'
      ? `Berdasarkan hasil evaluasi ${battery.label}, kandidat memperoleh skor komposit ${totalScore} dengan profil aspek psikologis yang memenuhi seluruh standar kompetensi jabatan (${battery.targetPositions}). Kandidat DIREKOMENDASIKAN untuk melanjutkan tahapan penempatan.`
      : recommendation === 'DIPERTIMBANGKAN'
      ? `Kandidat memperoleh skor komposit ${totalScore} pada ${battery.label}. Secara umum potensi kerja memadai namun terdapat aspek yang berada pada batas bawah standar sehingga DIPERTIMBANGKAN dengan catatan supervisi dari koordinator lapangan.`
      : `Berdasarkan hasil evaluasi ${battery.label}, kandidat memperoleh skor komposit ${totalScore} dan belum memenuhi standar minimal pada aspek psikologis utama jabatan, sehingga TIDAK DIREKOMENDASIKAN.`;

  return {
    totalScore,
    recommendation,
    status: 'COMPLETED',
    aspectScores,
    subtestResults,
    narrativeSummary,
  };
}