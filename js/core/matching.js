(function (global) {
  'use strict';
  const RE = (global.RE = global.RE || {});

  function norm(str) {
    return String(str || '').trim().toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
  }

  RE.matching = {
    scoreProperty(property, request) {
      let score = 0;
      const reasons = [];
      const warnings = [];

      // 1. Property Type (30 points)
      if (!request.typeId || request.typeId === 'any' || property.typeId === request.typeId) {
        score += 30;
        reasons.push('نوع العقار مطابق تماماً');
      } else {
        warnings.push('نوع العقار مختلف');
      }

      // 2. Area / Alternative Areas (25 points)
      const propArea = norm(property.area);
      const reqArea = norm(request.area);
      const altList = (request.altAreas || []).map(norm).filter(Boolean);

      if (!reqArea || propArea === reqArea || (propArea && reqArea && propArea.includes(reqArea))) {
        score += 25;
        reasons.push(`في المنطقة المطلوبة (${property.area})`);
      } else if (altList.some((a) => propArea === a || propArea.includes(a))) {
        score += 20;
        reasons.push(`ضمن المناطق البديلة (${property.area})`);
      } else if (request.governorate && norm(property.governorate) === norm(request.governorate)) {
        score += 10;
        reasons.push(`نفس المحافظة (${property.governorate})`);
      } else {
        warnings.push(`منطقة مختلفة (${property.area})`);
      }

      // 3. Price Range (25 points)
      const validPrice = RE.getValidOfferPrice(property);
      const price = validPrice ? Number(validPrice) : 0;
      const minP = Number(request.minPrice || 0);
      const maxP = Number(request.maxPrice || 0);

      if (!minP && !maxP) {
        score += 25;
      } else if (price > 0) {
        const lowerOk = !minP || price >= minP;
        const upperOk = !maxP || price <= maxP;
        if (lowerOk && upperOk) {
          score += 25;
          reasons.push('السعر ضمن الميزانية المطلوبة');
        } else {
          // Near budget check (within 15%)
          const diffMax = maxP && price > maxP ? (price - maxP) / maxP : 0;
          const diffMin = minP && price < minP ? (minP - price) / minP : 0;
          const maxDiff = Math.max(diffMax, diffMin);
          if (maxDiff <= 0.15) {
            score += 15;
            reasons.push(`السعر قريب من الميزانية (فارق ${Math.round(maxDiff * 100)}%)`);
          } else if (maxDiff <= 0.28) {
            score += 7;
            warnings.push(`السعر يتجاوز النطاق بنسبة ${Math.round(maxDiff * 100)}%`);
          } else {
            warnings.push('السعر خارج النطاق المطلوب');
          }
        }
      }

      // 4. Area Size (15 points)
      const size = Number(property.size || 0);
      const reqSize = Number(request.requiredSize || 0);
      if (!reqSize) {
        score += 15;
      } else if (size > 0) {
        const diffRatio = Math.abs(size - reqSize) / reqSize;
        if (size >= reqSize * 0.9 && size <= reqSize * 1.35) {
          score += 15;
          reasons.push(`المساحة مناسبة (${size} م²)`);
        } else if (diffRatio <= 0.25) {
          score += 9;
          reasons.push(`المساحة قريبة (${size} م²)`);
        } else {
          warnings.push(`المساحة (${size} م²) تختلف عن المطلوب`);
        }
      }

      // 5. Special Conditions keyword match (5 points)
      const special = norm(request.specialConditions);
      if (!special) {
        score += 5;
      } else {
        const propText = norm(`${property.description} ${property.notes} ${property.locationText} ${property.street}`);
        const keywords = special.split(/[\s,،]+/).filter((w) => w.length >= 2);
        const hits = keywords.filter((kw) => propText.includes(kw));
        if (keywords.length && hits.length > 0) {
          const pts = Math.min(5, Math.round((hits.length / keywords.length) * 5));
          score += pts;
          reasons.push(`تطابق في الشروط الخاصة (${hits.join('، ')})`);
        }
      }

      return {
        property,
        score: Math.min(100, Math.max(0, Math.round(score))),
        reasons,
        warnings
      };
    },

    findMatchesForRequest(request, options = {}) {
      const includeUnavailable = Boolean(options.includeUnavailable);
      const props = RE.storage.getState().properties || [];
      const eligible = props.filter((p) => {
        if (p.isDraft) return false;
        if (includeUnavailable) return true;
        return RE.isPropertyAvailable(p);
      });

      const scored = eligible
        .map((p) => this.scoreProperty(p, request))
        .filter((r) => r.score >= 40)
        .sort((a, b) => b.score - a.score);

      return {
        exactMatches: scored.filter((r) => r.score >= 75),
        nearMatches: scored.filter((r) => r.score >= 40 && r.score < 75),
        all: scored
      };
    },

    findMatchesForProperty(property) {
      const reqs = RE.storage.getState().requests || [];
      return reqs
        .filter((r) => r.status !== 'closed')
        .map((req) => ({ request: req, ...this.scoreProperty(property, req) }))
        .filter((m) => m.score >= 65)
        .sort((a, b) => b.score - a.score);
    },

    buildClientOfferMessage(request, properties) {
      const settings = RE.storage.getState().settings;
      const currency = settings.currency || 'د.ك';
      const lines = [
        `السلام عليكم أستاذ/ة *${request.clientName}*،`,
        `معكم *${settings.companyName}*، نشارككم أفضل العقارات المختارة لطلبكم:`,
        ''
      ];
      properties.forEach((p, idx) => {
        const mapLink = RE.adapters.buildGoogleMapsUrl(p);
        const offerText = RE.formatOfferPrice(p);
        const areaVal = Number(p.size || p.specs?.unitArea || 0);
        lines.push(
          `*${idx + 1}. [${p.code}] ${p.typeLabel} - ${p.area} (${p.governorate})*`,
          `• المساحة: ${areaVal.toLocaleString()} م² | ${offerText}`,
          p.locationText ? `• الموقع: ${p.locationText}` : '',
          `• خريطة الموقع: ${mapLink}`,
          ''
        );
      });
      lines.push(`للتفاصيل والمعاينة يسعدنا تواصلكم عبر: ${settings.phone}`);
      return lines.filter((l) => l !== '').join('\n');
    }
  };
})(window);
