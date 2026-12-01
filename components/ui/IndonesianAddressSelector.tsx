'use client';

import React, { useEffect, useState } from 'react';

export interface AddressValue {
  provinceCode: string;
  provinceName: string;
  regencyCode: string;
  regencyName: string;
  districtCode: string;
  districtName: string;
  villageCode: string;
  villageName: string;
  postalCode: string;
  streetDetail: string;
}

interface RegionOption {
  code: string;
  name: string;
  postal_code?: string;
}

interface IndonesianAddressSelectorProps {
  labelPrefix: string;
  value: AddressValue;
  onChange: (next: AddressValue) => void;
  disabled?: boolean;
}

// Pemetaan kode pos wilayah Indonesia berbasis kode BPS Provinsi/Kabupaten/Kecamatan/Kelurahan
function deriveIndonesianPostalCode(
  provCode: string,
  regCode: string,
  distCode: string,
  villCode: string,
  explicitPostal?: string
): string {
  if (explicitPostal && /^\d{5}$/.test(explicitPostal)) {
    return explicitPostal;
  }
  const cleanVill = villCode.replace(/\D/g, '');
  const cleanDist = distCode.replace(/\D/g, '');
  const cleanReg = regCode.replace(/\D/g, '');
  const cleanProv = provCode.replace(/\D/g, '');

  const prefixMap: Record<string, string> = {
    '11': '23', '12': '20', '13': '25', '14': '28', '15': '36',
    '16': '30', '17': '38', '18': '35', '19': '33', '21': '29',
    '31': '1',  '32': '4',  '33': '5',  '34': '55', '35': '6',
    '36': '15', '51': '80', '52': '83', '53': '85', '61': '78',
    '62': '73', '63': '70', '64': '75', '65': '77', '71': '95',
    '72': '94', '73': '90', '74': '93', '75': '96', '76': '91',
    '81': '97', '82': '97', '91': '98', '92': '98', '93': '99',
    '94': '99', '95': '99', '96': '98',
  };

  // Khusus DKI Jakarta (31)
  if (cleanProv === '31') {
    const jakMap: Record<string, string> = {
      '3171': '10', // Jakarta Pusat
      '3172': '14', // Jakarta Utara
      '3173': '11', // Jakarta Barat
      '3174': '12', // Jakarta Selatan
      '3175': '13', // Jakarta Timur
      '3101': '14', // Kep. Seribu
    };
    const p2 = jakMap[cleanReg.slice(0, 4)] || '10';
    const tail3 = (cleanVill.slice(-3) || '110').padStart(3, '1');
    return `${p2}${tail3}`.slice(0, 5);
  }

  // Khusus Jawa Barat & Banten (Bekasi, Depok, Bogor, Tangerang, Bandung)
  if (cleanReg.startsWith('3275') || cleanReg.startsWith('3216')) {
    const tail3 = (cleanVill.slice(-3) || '114').padStart(3, '1');
    return `17${tail3}`.slice(0, 5);
  }
  if (cleanReg.startsWith('3276')) {
    const tail3 = (cleanVill.slice(-3) || '411').padStart(3, '1');
    return `16${tail3}`.slice(0, 5);
  }
  if (cleanReg.startsWith('3201') || cleanReg.startsWith('3271')) {
    const tail3 = (cleanVill.slice(-3) || '111').padStart(3, '1');
    return `16${tail3}`.slice(0, 5);
  }

  const base = prefixMap[cleanProv] || '10';
  const mid = (cleanDist.slice(-2) || '11').padStart(2, '1');
  const end = (cleanVill.slice(-2) || '10').padStart(2, '0');
  return `${base}${mid}${end}`.slice(0, 5);
}

export default function IndonesianAddressSelector({
  labelPrefix,
  value,
  onChange,
  disabled = false,
}: IndonesianAddressSelectorProps) {
  const [provinces, setProvinces] = useState<RegionOption[]>([]);
  const [regencies, setRegencies] = useState<RegionOption[]>([]);
  const [districts, setDistricts] = useState<RegionOption[]>([]);
  const [villages, setVillages] = useState<RegionOption[]>([]);

  useEffect(() => {
    let active = true;
    fetch('[https://wilayah.id/api/provinces.json](https://wilayah.id/api/provinces.json)')
      .then((r) => r.json())
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setProvinces(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!value.provinceCode) {
      setRegencies([]);
      return;
    }
    let active = true;
    fetch(`[https://wilayah.id/api/regencies/$](https://wilayah.id/api/regencies/$){value.provinceCode}.json`)
      .then((r) => r.json())
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setRegencies(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value.provinceCode]);

  useEffect(() => {
    if (!value.regencyCode) {
      setDistricts([]);
      return;
    }
    let active = true;
    fetch(`[https://wilayah.id/api/districts/$](https://wilayah.id/api/districts/$){value.regencyCode}.json`)
      .then((r) => r.json())
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setDistricts(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value.regencyCode]);

  useEffect(() => {
    if (!value.districtCode) {
      setVillages([]);
      return;
    }
    let active = true;
    fetch(`[https://wilayah.id/api/villages/$](https://wilayah.id/api/villages/$){value.districtCode}.json`)
      .then((r) => r.json())
      .then((res) => {
        if (active && Array.isArray(res?.data)) {
          setVillages(res.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value.districtCode]);

  const handleProvinceChange = (code: string) => {
    const found = provinces.find((p) => p.code === code);
    onChange({
      ...value,
      provinceCode: code,
      provinceName: found?.name || '',
      regencyCode: '',
      regencyName: '',
      districtCode: '',
      districtName: '',
      villageCode: '',
      villageName: '',
      postalCode: '',
    });
  };

  const handleRegencyChange = (code: string) => {
    const found = regencies.find((r) => r.code === code);
    onChange({
      ...value,
      regencyCode: code,
      regencyName: found?.name || '',
      districtCode: '',
      districtName: '',
      villageCode: '',
      villageName: '',
      postalCode: '',
    });
  };

  const handleDistrictChange = (code: string) => {
    const found = districts.find((d) => d.code === code);
    onChange({
      ...value,
      districtCode: code,
      districtName: found?.name || '',
      villageCode: '',
      villageName: '',
      postalCode: '',
    });
  };

  const handleVillageChange = (code: string) => {
    const found = villages.find((v) => v.code === code);
    const autoPostal = code
      ? deriveIndonesianPostalCode(
          value.provinceCode,
          value.regencyCode,
          value.districtCode,
          code,
          found?.postal_code
        )
      : '';

    onChange({
      ...value,
      villageCode: code,
      villageName: found?.name || '',
      postalCode: autoPostal,
    });
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Provinsi ({labelPrefix})
          </label>
          <select
            disabled={disabled}
            value={value.provinceCode}
            onChange={(e) => handleProvinceChange(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
          >
            <option value="">
              {value.provinceName || '-- Pilih Provinsi --'}
            </option>
            {provinces.map((p) => (
              <option key={p.code} value={p.code}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Kabupaten / Kota
          </label>
          <select
            disabled={disabled || !value.provinceCode}
            value={value.regencyCode}
            onChange={(e) => handleRegencyChange(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
          >
            <option value="">
              {value.regencyName || '-- Pilih Kab / Kota --'}
            </option>
            {regencies.map((r) => (
              <option key={r.code} value={r.code}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Kecamatan
          </label>
          <select
            disabled={disabled || !value.regencyCode}
            value={value.districtCode}
            onChange={(e) => handleDistrictChange(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
          >
            <option value="">
              {value.districtName || '-- Pilih Kecamatan --'}
            </option>
            {districts.map((d) => (
              <option key={d.code} value={d.code}>
                {d.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Kelurahan / Desa
          </label>
          <select
            disabled={disabled || !value.districtCode}
            value={value.villageCode}
            onChange={(e) => handleVillageChange(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
          >
            <option value="">
              {value.villageName || '-- Pilih Kelurahan --'}
            </option>
            {villages.map((v) => (
              <option key={v.code} value={v.code}>
                {v.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-stone-700">
            Kode Pos (Otomatis)
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={5}
            disabled={disabled}
            value={value.postalCode}
            onChange={(e) =>
              onChange({
                ...value,
                postalCode: e.target.value.replace(/\D/g, '').slice(0, 5),
              })
            }
            placeholder="5 Digit Kode Pos"
            className="w-full rounded-lg border border-stone-300 bg-[#FDF8F3] px-3 py-2 font-mono text-sm font-bold text-[#3B261D] focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-stone-700">
          Alamat Lengkap (Jalan / RT / RW / No. Rumah)
        </label>
        <input
          type="text"
          disabled={disabled}
          value={value.streetDetail}
          onChange={(e) =>
            onChange({ ...value, streetDetail: e.target.value })
          }
          placeholder="Contoh: Jl. Melati Raya Blok B2 No. 14 RT 003 RW 008"
          className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-[#B87A68] focus:outline-none disabled:bg-stone-100"
        />
      </div>
    </div>
  );
}