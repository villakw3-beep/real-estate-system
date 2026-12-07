(function () {
  const RE = (window.RE = window.RE || {});

  const ONES = [
    '', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة',
    'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر',
    'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'
  ];

  const TENS = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];

  const HUNDREDS = [
    '', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة',
    'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'
  ];

  function convertBelowThousand(n) {
    const num = Math.floor(Number(n) || 0);
    if (num === 0) return '';
    const parts = [];
    const h = Math.floor(num / 100);
    const rem = num % 100;
    if (h > 0) parts.push(HUNDREDS[h]);
    if (rem > 0) {
      if (rem < 20) {
        parts.push(ONES[rem]);
      } else {
        const u = rem % 10;
        const t = Math.floor(rem / 10);
        if (u > 0) {
          parts.push(`${ONES[u]} و${TENS[t]}`);
        } else {
          parts.push(TENS[t]);
        }
      }
    }
    return parts.join(' و');
  }

  function pluralScale(count, singular, dual, plural3to10, singularAccusative) {
    if (count === 1) return singular;
    if (count === 2) return dual;
    const mod100 = count % 100;
    if (mod100 >= 3 && mod100 <= 10) return `${convertBelowThousand(count)} ${plural3to10}`;
    return `${convertBelowThousand(count)} ${singularAccusative}`;
  }

  function convertIntegerToArabic(n) {
    const num = Math.floor(Number(n) || 0);
    if (num === 0) return 'صفر';
    const parts = [];

    const millions = Math.floor(num / 1000000);
    const thousands = Math.floor((num % 1000000) / 1000);
    const rest = num % 1000;

    if (millions > 0) {
      parts.push(pluralScale(millions, 'مليون', 'مليونان', 'ملايين', 'مليون'));
    }
    if (thousands > 0) {
      parts.push(pluralScale(thousands, 'ألف', 'ألفان', 'آلاف', 'ألف'));
    }
    if (rest > 0) {
      parts.push(convertBelowThousand(rest));
    }

    return parts.join(' و');
  }

  function dinarUnit(n) {
    if (n === 1) return 'دينار كويتي';
    if (n === 2) return 'ديناران كويتيان';
    const mod100 = n % 100;
    if (mod100 >= 3 && mod100 <= 10) return 'دنانير كويتية';
    return 'ديناراً كويتياً';
  }

  function filsUnit(n) {
    if (n === 1) return 'فلس';
    if (n === 2) return 'فلسان';
    const mod100 = n % 100;
    if (mod100 >= 3 && mod100 <= 10) return 'فلوس';
    return 'فلساً';
  }

  RE.tafqeetKwd = function tafqeetKwd(rawAmount) {
    const num = Number(rawAmount);
    if (!Number.isFinite(num) || num <= 0) return '';

    const rounded = Math.round(num * 1000) / 1000;
    const dinars = Math.floor(rounded);
    const fils = Math.round((rounded - dinars) * 1000);

    const chunks = [];
    if (dinars > 0) {
      if (dinars === 1 || dinars === 2) {
        chunks.push(dinarUnit(dinars));
      } else {
        chunks.push(`${convertIntegerToArabic(dinars)} ${dinarUnit(dinars)}`);
      }
    }
    if (fils > 0) {
      if (fils === 1 || fils === 2) {
        chunks.push(filsUnit(fils));
      } else {
        chunks.push(`${convertIntegerToArabic(fils)} ${filsUnit(fils)}`);
      }
    }

    if (!chunks.length) return '';
    return `فقط ${chunks.join(' و')} لا غير`;
  };

  RE.formatKwd = function formatKwd(rawAmount, decimals = 3) {
    const num = Number(rawAmount);
    if (!Number.isFinite(num)) return '0.000 د.ك';
    return `${num.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })} د.ك`;
  };
})();
