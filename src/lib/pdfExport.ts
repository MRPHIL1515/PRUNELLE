import { jsPDF } from 'jspdf';
import {
  CONTRACEPTION_EVENT_LABELS,
  CONTRACEPTION_LOG_METHOD_LABELS,
  CONTRACEPTION_METHOD_LABELS,
  DISCHARGE_LABELS,
  EJACULATION_LABELS,
  FLOW_LABELS,
  PREGNANCY_RESULT_LABELS,
  SYMPTOMS_CATALOG,
  ContraceptionLog,
  DailyLog,
  IntimacyLog,
  PregnancyTest,
  UserProfile,
  parseSymptomsList,
} from '../types/cycleCare';
import { CycleAnalysis, formatFrenchDate } from './cycleEngine';

interface ExportDataPayload {
  profile: UserProfile | null;
  analysis: CycleAnalysis;
  dailyLogs: DailyLog[];
  intimacyLogs: IntimacyLog[];
  contraceptionLogs: ContraceptionLog[];
  pregnancyTests: PregnancyTest[];
  includeIntimacyDetails: boolean;
}

export function exportCycleCarePdf(payload: ExportDataPayload): void {
  const {
    profile,
    analysis,
    dailyLogs,
    intimacyLogs,
    contraceptionLogs,
    pregnancyTests,
    includeIntimacyDetails,
  } = payload;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  let y = 18;

  const ensureSpace = (needed = 12) => {
    if (y + needed > pageHeight - 16) {
      doc.addPage();
      y = 18;
    }
  };

  const writeSectionTitle = (title: string) => {
    ensureSpace(16);
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(124, 77, 139);
    doc.text(title, margin, y);
    y += 2;
    doc.setDrawColor(237, 216, 226);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
    doc.setTextColor(36, 22, 33);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
  };

  // Header
  doc.setFillColor(253, 245, 248);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(124, 77, 139);
  doc.text('PRUNELLE CARE', margin, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(110, 88, 105);
  doc.text(
    `Bilan personnel · Exporté le ${formatFrenchDate(analysis.todayStr)}`,
    margin,
    23
  );
  doc.text(
    `Profil : ${profile?.displayName || 'Suivi personnel'}`,
    margin,
    29
  );
  y = 42;

  // Disclaimer
  doc.setFontSize(8.5);
  doc.setTextColor(110, 88, 105);
  const disclaimer = doc.splitTextToSize(
    "Document personnel généré localement. Les estimations d'ovulation, de période fertile et de grossesse sont fournies à titre indicatif et ne constituent pas un diagnostic médical.",
    pageWidth - margin * 2
  );
  doc.text(disclaimer, margin, y);
  y += disclaimer.length * 4 + 4;

  // 1. Synthèse du cycle
  writeSectionTitle('1. Synthèse du cycle et prédictions');
  const summaryLines = [
    `Durée moyenne du cycle : ${analysis.averageCycleLength} jours`,
    `Durée moyenne des règles : ${analysis.averagePeriodLength} jours`,
    `Variation observée : ${
      analysis.cycleVariation.min !== null
        ? `${analysis.cycleVariation.min} à ${analysis.cycleVariation.max} jours (amplitude ${analysis.cycleVariation.spread} j)`
        : 'Données insuffisantes (< 2 cycles complets)'
    }`,
    `Dernières règles : ${
      analysis.lastPeriodStart
        ? `${formatFrenchDate(analysis.lastPeriodStart)}${
            analysis.lastPeriodEnd ? ` au ${formatFrenchDate(analysis.lastPeriodEnd)}` : ''
          }`
        : 'Aucune période enregistrée'
    }`,
    `Prochaines règles estimées : ${
      analysis.nextPeriodDate ? formatFrenchDate(analysis.nextPeriodDate) : 'Non estimée'
    }`,
    `Ovulation estimée : ${
      analysis.ovulationDate ? formatFrenchDate(analysis.ovulationDate) : 'Non estimée'
    }`,
    `Fenêtre fertile estimée : ${
      analysis.fertileWindow
        ? `${formatFrenchDate(analysis.fertileWindow.start)} au ${formatFrenchDate(analysis.fertileWindow.end)}`
        : 'Non estimée'
    }`,
    `Contraception principale : ${
      profile ? CONTRACEPTION_METHOD_LABELS[profile.contraceptionMethod] : 'Non renseignée'
    }`,
  ];

  for (const line of summaryLines) {
    ensureSpace(6);
    doc.text(`• ${line}`, margin, y);
    y += 5.5;
  }

  // 2. Historique des cycles
  if (analysis.cycles.length > 0) {
    writeSectionTitle('2. Historique des cycles enregistrés');
    const recentCycles = [...analysis.cycles].reverse().slice(0, 12);
    for (const c of recentCycles) {
      ensureSpace(6);
      const lenText = c.cycleLength !== null ? ` · Cycle : ${c.cycleLength} j` : ' · Cycle en cours';
      doc.text(
        `${formatFrenchDate(c.startDate)} → ${formatFrenchDate(c.endDate)} · Règles : ${c.periodLength} j${lenText}`,
        margin,
        y
      );
      y += 5.5;
    }
  }

  // 3. Journaux quotidiens & Symptômes
  const sortedDaily = [...dailyLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
  if (sortedDaily.length > 0) {
    writeSectionTitle('3. Journaux quotidiens et symptômes récents');
    for (const log of sortedDaily) {
      const syms = parseSymptomsList(log.symptoms).map((s) => {
        const found = SYMPTOMS_CATALOG.find((item) => item.id === s.id);
        return `${found?.label ?? s.id} (${s.intensity}/3)`;
      });
      const parts: string[] = [];
      if (log.flowIntensity !== 'none') parts.push(`Flux : ${FLOW_LABELS[log.flowIntensity]}`);
      if (log.spotting) parts.push('Spotting');
      if (log.periodLate) parts.push('Retard signalé');
      if (log.discharge !== 'aucune') parts.push(`Pertes : ${DISCHARGE_LABELS[log.discharge]}`);
      if (syms.length > 0) parts.push(`Symptômes : ${syms.join(', ')}`);
      if (log.notes) {
        parts.push(
          log.isEncrypted ? 'Note : [Chiffrée — déverrouillez votre coffre avant export]' : `Note : ${log.notes}`
        );
      }

      const rowText = `${formatFrenchDate(log.date)} — ${parts.join(' · ') || 'Saisie enregistrée'}`;
      const wrapped = doc.splitTextToSize(rowText, pageWidth - margin * 2);
      ensureSpace(wrapped.length * 4.8 + 2);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4.8 + 2;
    }
  }

  // 4. Contraception
  const sortedContra = [...contraceptionLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);
  if (sortedContra.length > 0) {
    writeSectionTitle('4. Suivi de contraception');
    for (const item of sortedContra) {
      ensureSpace(6);
      const timeTxt = item.time ? ` à ${item.time}` : '';
      const noteTxt = item.notes
        ? item.isEncrypted
          ? ' · [Note chiffrée]'
          : ` · ${item.notes}`
        : '';
      const wrapped = doc.splitTextToSize(
        `${formatFrenchDate(item.date)}${timeTxt} — ${CONTRACEPTION_LOG_METHOD_LABELS[item.method]} (${CONTRACEPTION_EVENT_LABELS[item.eventType]})${noteTxt}`,
        pageWidth - margin * 2
      );
      ensureSpace(wrapped.length * 4.8 + 2);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4.8 + 1.5;
    }
  }

  // 5. Tests de grossesse
  const sortedTests = [...pregnancyTests].sort((a, b) => b.date.localeCompare(a.date));
  if (sortedTests.length > 0) {
    writeSectionTitle('5. Tests de grossesse');
    for (const test of sortedTests) {
      ensureSpace(6);
      const noteTxt = test.notes
        ? test.isEncrypted
          ? ' · [Note chiffrée]'
          : ` · ${test.notes}`
        : '';
      doc.text(
        `${formatFrenchDate(test.date)} — Résultat : ${PREGNANCY_RESULT_LABELS[test.result]}${noteTxt}`,
        margin,
        y
      );
      y += 5.5;
    }
  }

  // 6. Rapports sexuels (optionnel)
  if (includeIntimacyDetails && intimacyLogs.length > 0) {
    writeSectionTitle('6. Journal des rapports sexuels');
    const sortedIntimacy = [...intimacyLogs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 40);
    for (const r of sortedIntimacy) {
      const details = [
        `${formatFrenchDate(r.date)}${r.time ? ` à ${r.time}` : ''}`,
        r.protected ? 'Protégé' : 'Non protégé',
        r.condomUsed
          ? `Préservatif (${r.condomCorrectlyUsed ? 'usage correct' : 'incident'})`
          : 'Sans préservatif',
        `Éjaculation : ${EJACULATION_LABELS[r.ejaculation]}`,
      ];
      if (r.contraceptionUsed) details.push(`Contraception : ${r.contraceptionUsed}`);
      if (r.emergencyContraception) {
        details.push(
          `Contraception d'urgence${r.emergencyDateTime ? ` (${r.emergencyDateTime})` : ''}`
        );
      }
      if (r.notes) details.push(r.isEncrypted ? '[Note chiffrée]' : r.notes);
      const wrapped = doc.splitTextToSize(details.join(' · '), pageWidth - margin * 2);
      ensureSpace(wrapped.length * 4.8 + 2);
      doc.text(wrapped, margin, y);
      y += wrapped.length * 4.8 + 2;
    }
  }

  doc.save(`PRUNELLE-CARE-Bilan-${analysis.todayStr}.pdf`);
}
