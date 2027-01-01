import { useCallback, useEffect, useRef, useState } from 'react';
import { Menu, Moon, PauseCircle, Plus, Sun } from 'lucide-react';
import { useTheme } from './hooks/useTheme';
import { useCloudSync } from './hooks/useCloudSync';
import type {
  AnalysisResult,
  CallerClaim,
  CheckMode,
  DisputeReportContext,
  NavView,
  QuickSample,
  ScamPlaybook,
  TrustedContact,
  WatchlistEntry,
  WatchlistStatus,
} from './types/fraud';
import { analyzeInput, normalizeEntityValue } from './utils/analyzer';
import {
  loadHistory,
  loadWatchlist,
  saveHistory,
  saveWatchlist,
} from './utils/storage';
import {
  loadLanguage,
  loadTrustedContacts,
  saveLanguage,
  saveTrustedContacts,
} from './utils/disputeAndContacts';
import {
  loadLocalIncidents,
  loadRecoveryState,
  saveLocalIncidents,
  saveRecoveryState,
  type RecoveryState,
} from './utils/threatAnalytics';
import {
  REFERENCE_REGIONAL_INCIDENTS,
  type RegionalIncident,
} from './data/threatData';
import { TRANSLATIONS, type AppLanguage } from './i18n/translations';
import { Sidebar } from './components/Sidebar';
import { CheckerView } from './components/CheckerView';
import { CheckLogView } from './components/CheckLogView';
import { WatchlistView } from './components/WatchlistView';
import { ScamGuideView } from './components/ScamGuideView';
import { UpiScannerView } from './components/UpiScannerView';
import { CallerSmsView } from './components/CallerSmsView';
import { ThreatRadarView } from './components/ThreatRadarView';
import { SafetyToolsView } from './components/SafetyToolsView';
import { EmergencyCardView } from './components/EmergencyCardView';
import { RecoveryTrackerView } from './components/RecoveryTrackerView';
import { ScamDrillView } from './components/ScamDrillView';
import { FamilyDashboardView } from './components/FamilyDashboardView';
import {
  ScamAlertFeedView,
  type AlertReportDraft,
} from './components/ScamAlertFeedView';
import {
  loadHouseholdName,
  loadReviewedAlertIds,
  saveHouseholdName,
  saveReviewedAlertIds,
} from './utils/familySync';
import { PauseVerifyModal } from './components/PauseVerifyModal';
import { DisputePacketModal } from './components/DisputePacketModal';
import { FamilyAlertModal } from './components/FamilyAlertModal';
import { OfflineIndicator } from './components/PWAInstallButton';

export default function App() {
  const { isDark, toggleTheme } = useTheme();
  const [activeView, setActiveView] = useState<NavView>('checker');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [history, setHistory] = useState<AnalysisResult[]>(() => loadHistory());
  const [watchlist, setWatchlist] = useState<WatchlistEntry[]>(() => loadWatchlist());
  const [language, setLanguage] = useState<AppLanguage>(() => {
    const saved = loadLanguage();
    return saved in TRANSLATIONS ? (saved as AppLanguage) : 'en';
  });
  const [trustedContacts, setTrustedContacts] = useState<TrustedContact[]>(() =>
    loadTrustedContacts()
  );
  const [localIncidents, setLocalIncidents] = useState<RegionalIncident[]>(() =>
    loadLocalIncidents()
  );
  const [recoveryState, setRecoveryState] = useState<RecoveryState>(() =>
    loadRecoveryState()
  );
  const [householdName, setHouseholdName] = useState<string>(() =>
    loadHouseholdName()
  );
  const [reviewedAlertIds, setReviewedAlertIds] = useState<string[]>(() =>
    loadReviewedAlertIds()
  );

  const [inputValue, setInputValue] = useState('');
  const [mode, setMode] = useState<CheckMode>('auto');
  const [callerClaim, setCallerClaim] = useState<CallerClaim>('unknown');
  const [validationError, setValidationError] = useState('');
  const [currentResult, setCurrentResult] = useState<AnalysisResult | null>(null);

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [disputeContext, setDisputeContext] = useState<DisputeReportContext | null>(null);
  const [familyAlertContext, setFamilyAlertContext] = useState<DisputeReportContext | null>(null);
  const [upiScanInput, setUpiScanInput] = useState('');
  const [csPhone, setCsPhone] = useState('');
  const [csSender, setCsSender] = useState('');
  const [csMessage, setCsMessage] = useState('');
  const [csClaim, setCsClaim] = useState<CallerClaim>('unknown');
  const [alertDraft, setAlertDraft] = useState<AlertReportDraft | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const t = TRANSLATIONS[language];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedUpi = params.get('upi');
    const sharedText = params.get('text');
    const sharedTitle = params.get('title');
    if (sharedUpi) {
      setUpiScanInput(sharedUpi);
      setActiveView('upi_scanner');
    } else if (sharedText) {
      const upiMatch = sharedText.match(/upi:\/\/[^\s]+/i);
      if (upiMatch) {
        setUpiScanInput(upiMatch[0]);
        setActiveView('upi_scanner');
      } else {
        setCsMessage(sharedTitle ? `${sharedTitle} — ${sharedText}` : sharedText);
        setActiveView('caller_sms');
      }
    }
  }, []);

  useEffect(() => {
    saveHistory(history);
  }, [history]);

  useEffect(() => {
    saveWatchlist(watchlist);
  }, [watchlist]);

  useEffect(() => {
    saveLanguage(language);
  }, [language]);

  useEffect(() => {
    saveTrustedContacts(trustedContacts);
  }, [trustedContacts]);

  useEffect(() => {
    saveLocalIncidents(localIncidents);
  }, [localIncidents]);

  useEffect(() => {
    saveRecoveryState(recoveryState);
  }, [recoveryState]);

  useEffect(() => {
    saveHouseholdName(householdName);
  }, [householdName]);

  useEffect(() => {
    saveReviewedAlertIds(reviewedAlertIds);
  }, [reviewedAlertIds]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  const cloud = useCloudSync(notify);
  const isCloudHouseholdActive = Boolean(cloud.user && cloud.activeHouseholdMeta);
  const effectiveContacts = isCloudHouseholdActive ? cloud.cloudContacts : trustedContacts;
  const effectiveWatchlist = isCloudHouseholdActive ? cloud.cloudWatchlist : watchlist;

  // Sync active household name when switching or joining cloud household
  useEffect(() => {
    if (cloud.activeHouseholdMeta?.name) {
      setHouseholdName(cloud.activeHouseholdMeta.name);
    }
  }, [cloud.activeHouseholdMeta?.id, cloud.activeHouseholdMeta?.name]);

  const runCheck = useCallback(
    (
      raw: string,
      checkMode: CheckMode,
      claim: CallerClaim,
      activeWatchlist: WatchlistEntry[] = effectiveWatchlist
    ) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        setValidationError('Paste a UPI link, phone number, web link, or message before running a check.');
        return null;
      }
      if (trimmed.length < 4) {
        setValidationError('Input is too short to analyze. Enter a valid UPI ID, number, link, or message.');
        return null;
      }
      setValidationError('');
      const res = analyzeInput(
        trimmed,
        checkMode,
        activeWatchlist,
        claim,
        cloud.communityReports
      );
      setCurrentResult(res);
      setHistory((prev) => [res, ...prev.filter((item) => item.id !== res.id)].slice(0, 60));
      if (isCloudHouseholdActive && (res.riskLevel === 'high' || res.riskLevel === 'critical')) {
        void cloud.shareAlert(res);
      }
      return res;
    },
    [effectiveWatchlist, isCloudHouseholdActive, cloud.shareAlert, cloud.communityReports]
  );

  const handleAnalyze = () => {
    runCheck(inputValue, mode, callerClaim);
  };

  const handleLoadSample = (sample: QuickSample) => {
    const nextClaim = sample.callerClaim || 'unknown';
    setInputValue(sample.input);
    setMode(sample.mode);
    setCallerClaim(nextClaim);
    setActiveView('checker');
    runCheck(sample.input, sample.mode, nextClaim);
  };

  const handleClear = () => {
    setInputValue('');
    setValidationError('');
    setCurrentResult(null);
  };

  const handleAddWatchlistFromResult = (
    status: WatchlistStatus,
    result: AnalysisResult
  ) => {
    const entityType: 'upi' | 'phone' | 'domain' =
      result.detectedType === 'call'
        ? 'phone'
        : result.detectedType === 'url'
          ? 'domain'
          : 'upi';

    const value =
      result.detectedType === 'message' && result.extractedEntities.length > 0
        ? result.extractedEntities[0].value
        : result.primaryIdentifier;

    const resolvedType: 'upi' | 'phone' | 'domain' =
      result.detectedType === 'message' && result.extractedEntities.length > 0
        ? result.extractedEntities[0].type === 'phone'
          ? 'phone'
          : result.extractedEntities[0].type === 'url'
            ? 'domain'
            : 'upi'
        : entityType;

    const normalized = normalizeEntityValue(value, resolvedType);
    const existing = watchlist.find(
      (entry) =>
        entry.entityType === resolvedType && entry.normalizedValue === normalized
    );

    let updatedWatchlist: WatchlistEntry[];
    if (existing) {
      updatedWatchlist = watchlist.map((entry) =>
        entry.id === existing.id ? { ...entry, status } : entry
      );
    } else {
      const newEntry: WatchlistEntry = {
        id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        value,
        normalizedValue: normalized,
        entityType: resolvedType,
        status,
        label: result.verdictTitle,
        notes: `Added from Pre-Check (${result.score}/100).`,
        addedAt: new Date().toISOString(),
      };
      updatedWatchlist = [newEntry, ...watchlist];
    }

    setWatchlist(updatedWatchlist);
    if (isCloudHouseholdActive) {
      const savedEntry = updatedWatchlist.find(
        (entry) => entry.entityType === resolvedType && entry.normalizedValue === normalized
      );
      if (savedEntry) {
        void cloud.upsertWatchlist(savedEntry);
      }
    }
    // Re-evaluate current result against the updated watchlist immediately
    const refreshed = analyzeInput(
      result.rawInput,
      result.detectedType === 'url' ? 'auto' : result.detectedType,
      updatedWatchlist,
      result.callerClaim || 'unknown',
      cloud.communityReports
    );
    setCurrentResult(refreshed);
    notify(
      status === 'blocked'
        ? `Blocked ${value} on your watchlist.`
        : `Marked ${value} as trusted on your watchlist.`
    );
  };

  const handleManualAddWatchlist = (payload: {
    value: string;
    entityType: 'upi' | 'phone' | 'domain';
    status: WatchlistStatus;
    label: string;
    notes: string;
  }): { error?: string } => {
    const normalized = normalizeEntityValue(payload.value, payload.entityType);
    if (!normalized) {
      return { error: 'Enter a valid UPI ID, phone number, or domain.' };
    }
    const exists = effectiveWatchlist.some(
      (entry) =>
        entry.entityType === payload.entityType &&
        entry.normalizedValue === normalized
    );
    if (exists) {
      return { error: 'This identifier is already on your watchlist.' };
    }
    const newEntry: WatchlistEntry = {
      id: `wl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      value: payload.value,
      normalizedValue: normalized,
      entityType: payload.entityType,
      status: payload.status,
      label: payload.label,
      notes: payload.notes,
      addedAt: new Date().toISOString(),
    };
    setWatchlist((prev) => [newEntry, ...prev]);
    if (isCloudHouseholdActive) {
      void cloud.upsertWatchlist(newEntry);
    }
    notify(`Saved ${payload.value} as ${payload.status}.`);
    return {};
  };

  const handleToggleWatchlistStatus = (id: string) => {
    const target = effectiveWatchlist.find((e) => e.id === id);
    if (isCloudHouseholdActive && target) {
      void cloud.upsertWatchlist({
        ...target,
        status: target.status === 'blocked' ? 'trusted' : 'blocked',
      });
    }
    setWatchlist((prev) =>
      prev.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status: entry.status === 'blocked' ? 'trusted' : 'blocked',
            }
          : entry
      )
    );
    notify('Updated watchlist status.');
  };

  const handleDeleteWatchlist = (id: string) => {
    if (isCloudHouseholdActive) {
      void cloud.removeWatchlist(id);
    }
    setWatchlist((prev) => prev.filter((entry) => entry.id !== id));
    notify('Removed entry from watchlist.');
  };

  const handleImportWatchlist = (imported: WatchlistEntry[]): number => {
    const existingKeys = new Set(
      effectiveWatchlist.map((w) => `${w.entityType}:${w.normalizedValue}`)
    );
    const uniqueNew = imported.filter((item) => {
      const key = `${item.entityType}:${item.normalizedValue}`;
      if (existingKeys.has(key)) return false;
      existingKeys.add(key);
      return true;
    });
    if (uniqueNew.length > 0) {
      setWatchlist((prev) => [...uniqueNew, ...prev]);
      if (isCloudHouseholdActive) {
        uniqueNew.slice(0, 20).forEach((entry) => {
          void cloud.upsertWatchlist(entry);
        });
      }
    }
    return uniqueNew.length;
  };

  const handleAddContact = (contact: Omit<TrustedContact, 'id'>) => {
    if (isCloudHouseholdActive) {
      void cloud.addContact(contact);
      return;
    }
    const next: TrustedContact = {
      ...contact,
      id: `ct-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setTrustedContacts((prev) => [...prev, next]);
    notify(`Saved ${contact.name} as a trusted contact.`);
  };

  const handleDeleteContact = (id: string) => {
    if (isCloudHouseholdActive) {
      void cloud.removeContact(id);
      return;
    }
    setTrustedContacts((prev) => prev.filter((c) => c.id !== id));
    notify('Removed trusted contact.');
  };

  const handleAddLocalIncident = (
    payload: Omit<RegionalIncident, 'id' | 'source' | 'daysAgo' | 'createdAt'>
  ) => {
    const next: RegionalIncident = {
      ...payload,
      id: `loc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      daysAgo: 0,
      source: 'local',
      createdAt: new Date().toISOString(),
    };
    setLocalIncidents((prev) => [next, ...prev]);
    notify(`Logged local incident in ${payload.city}, ${payload.region}.`);
  };

  const handleInspectEntity = (value: string, type: 'upi' | 'url' | 'phone') => {
    const nextMode: CheckMode =
      type === 'upi' ? 'upi' : type === 'phone' ? 'call' : 'auto';
    setInputValue(value);
    setMode(nextMode);
    setCallerClaim('unknown');
    runCheck(value, nextMode, 'unknown');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReopenLog = (entry: AnalysisResult) => {
    setInputValue(entry.rawInput);
    setMode(entry.detectedType === 'url' ? 'auto' : entry.detectedType);
    setCallerClaim(entry.callerClaim || 'unknown');
    setCurrentResult(entry);
    setValidationError('');
    setActiveView('checker');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteLog = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    notify('Removed entry from check log.');
  };

  const handleClearLog = () => {
    setHistory([]);
    notify('Cleared check log.');
  };

  const handleTestPlaybook = (playbook: ScamPlaybook) => {
    const nextClaim = playbook.testClaim || 'unknown';
    setInputValue(playbook.testInput);
    setMode(playbook.testMode);
    setCallerClaim(nextClaim);
    setActiveView('checker');
    runCheck(playbook.testInput, playbook.testMode, nextClaim);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTestWatchlistEntry = (entry: WatchlistEntry) => {
    const nextMode: CheckMode =
      entry.entityType === 'upi'
        ? 'upi'
        : entry.entityType === 'phone'
          ? 'call'
          : 'auto';
    setInputValue(entry.value);
    setMode(nextMode);
    setCallerClaim('unknown');
    setActiveView('checker');
    runCheck(entry.value, nextMode, 'unknown');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#101828]">
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        historyCount={history.length}
        watchlistCount={effectiveWatchlist.length}
        communityCount={cloud.communityReports.length}
        language={language}
        onLanguageChange={(next) => {
          setLanguage(next);
          notify('Language updated.');
        }}
        t={t}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineIndicator message={t.banner.offlineNotice} />

        {/* Single-row top header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[#E4E7EC] bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden rounded-lg p-2 text-[#475467] hover:bg-[#F2F4F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden text-[#667085] sm:inline whitespace-nowrap">
                ClearPay Guard
              </span>
              <span className="hidden text-[#98A2B3] sm:inline" aria-hidden="true">
                /
              </span>
              <span className="truncate font-semibold text-[#101828]">
                {t.nav[activeView]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-2.5 py-2 text-xs font-semibold text-[#344054] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] sm:px-3"
            >
              {isDark ? (
                <Sun className="h-3.5 w-3.5 text-[#B45309]" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
            </button>

            {activeView === 'checker' ? (
              <button
                type="button"
                onClick={() => setPauseModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D0D5DD] bg-white px-3 py-2 text-xs font-semibold text-[#101828] transition-colors hover:bg-[#F7F8FA] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] sm:px-3.5"
              >
                <PauseCircle className="h-3.5 w-3.5 text-[#1E3A5F]" aria-hidden="true" />
                <span>{t.actions.pauseVerify}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveView('checker');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#162B47] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A5F] sm:px-3.5"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.actions.newCheck}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {activeView === 'checker' && (
            <CheckerView
              inputValue={inputValue}
              onInputChange={(val) => {
                setInputValue(val);
                if (validationError) setValidationError('');
              }}
              mode={mode}
              onModeChange={setMode}
              callerClaim={callerClaim}
              onCallerClaimChange={setCallerClaim}
              validationError={validationError}
              result={currentResult}
              language={language}
              t={t}
              onAnalyze={handleAnalyze}
              onLoadSample={handleLoadSample}
              onClear={handleClear}
              onAddWatchlist={handleAddWatchlistFromResult}
              onOpenPauseModal={() => setPauseModalOpen(true)}
              onOpenDisputePacket={setDisputeContext}
              onOpenFamilyAlert={setFamilyAlertContext}
              onInspectEntity={handleInspectEntity}
              watchlist={effectiveWatchlist}
              communityReports={cloud.communityReports}
              onReportToCommunity={(res) => {
                const publicSignal = res.signals.find((s) => s.category !== 'Watchlist');
                const draftHeadline =
                  res.verdictTitle.toLowerCase().includes('watchlist') && publicSignal
                    ? publicSignal.title
                    : `${res.verdictTitle}: ${res.primaryIdentifier.slice(0, 60)}`;
                const draftSummary =
                  res.summary.toLowerCase().includes('watchlist') && publicSignal
                    ? publicSignal.explanation
                    : res.summary;
                setAlertDraft({
                  category:
                    res.detectedType === 'upi'
                      ? 'upi_collect'
                      : res.detectedType === 'call'
                        ? 'digital_arrest'
                        : 'kyc_sms',
                  headline: draftHeadline.slice(0, 120),
                  samplePattern: res.primaryIdentifier || res.rawInput.slice(0, 180),
                  summary: draftSummary.slice(0, 400),
                });
                setActiveView('alert_feed');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'alert_feed' && (
            <ScamAlertFeedView
              communityIncidents={cloud.communityReports}
              localIncidents={localIncidents}
              referenceIncidents={REFERENCE_REGIONAL_INCIDENTS}
              communityStatus={cloud.communityStatus}
              isSignedIn={Boolean(cloud.user)}
              currentUserUid={cloud.user?.uid || null}
              draftReport={alertDraft}
              onClearDraft={() => setAlertDraft(null)}
              onSignIn={() => void cloud.signIn()}
              onPublishCommunityReport={cloud.publishReport}
              onAddLocalIncident={handleAddLocalIncident}
              onConfirmCommunityReport={(id) => void cloud.confirmReport(id)}
              onDeleteCommunityReport={(id) => void cloud.removeReport(id)}
              onInspectPattern={(pattern) => {
                setInputValue(pattern);
                setMode('auto');
                setActiveView('checker');
                runCheck(pattern, 'auto', 'unknown');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onBlockIdentifier={(val, entityType, label) => {
                const res = handleManualAddWatchlist({
                  value: val,
                  entityType,
                  status: 'blocked',
                  label,
                  notes: 'Blocked from Community Scam Alert Feed.',
                });
                if (res.error) notify(res.error);
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'upi_scanner' && (
            <UpiScannerView
              inputValue={upiScanInput}
              onInputChange={setUpiScanInput}
              watchlist={watchlist}
              language={language}
              t={t}
              onSaveToLog={(res) => {
                setHistory((prev) => [res, ...prev.filter((item) => item.id !== res.id)].slice(0, 60));
                notify('Saved UPI scan to Check Log.');
              }}
              onBlockVpa={(vpa, label) => {
                const res = handleManualAddWatchlist({
                  value: vpa,
                  entityType: 'upi',
                  status: 'blocked',
                  label,
                  notes: 'Blocked from Real-Time UPI Scanner.',
                });
                if (res.error) notify(res.error);
              }}
              onOpenPauseModal={(res) => {
                setCurrentResult(res);
                setPauseModalOpen(true);
              }}
              onOpenDisputePacket={setDisputeContext}
              onOpenFamilyAlert={setFamilyAlertContext}
              onNotify={notify}
            />
          )}

          {activeView === 'caller_sms' && (
            <CallerSmsView
              phoneInput={csPhone}
              senderInput={csSender}
              messageInput={csMessage}
              callerClaim={csClaim}
              onPhoneChange={setCsPhone}
              onSenderChange={setCsSender}
              onMessageChange={setCsMessage}
              onCallerClaimChange={setCsClaim}
              watchlist={watchlist}
              language={language}
              t={t}
              onSaveToLog={(res) => {
                setHistory((prev) => [res, ...prev.filter((item) => item.id !== res.id)].slice(0, 60));
                notify('Saved Caller & SMS analysis to Check Log.');
              }}
              onBlockEntity={(val, entityType, label) => {
                const res = handleManualAddWatchlist({
                  value: val,
                  entityType,
                  status: 'blocked',
                  label,
                  notes: 'Blocked from Caller ID & SMS Shield.',
                });
                if (res.error) notify(res.error);
              }}
              onInspectUpi={(upiVal) => {
                setUpiScanInput(upiVal);
                setActiveView('upi_scanner');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onOpenDisputePacket={setDisputeContext}
              onOpenFamilyAlert={setFamilyAlertContext}
              onNotify={notify}
            />
          )}

          {activeView === 'radar' && (
            <ThreatRadarView
              localIncidents={localIncidents}
              communityIncidents={cloud.communityReports}
              communityStatus={cloud.communityStatus}
              referenceIncidents={REFERENCE_REGIONAL_INCIDENTS}
              isDark={isDark}
              isSignedIn={Boolean(cloud.user)}
              currentUserUid={cloud.user?.uid || null}
              onSignIn={() => void cloud.signIn()}
              onAddLocalIncident={handleAddLocalIncident}
              onPublishCommunityReport={cloud.publishReport}
              onConfirmCommunityReport={(id) => void cloud.confirmReport(id)}
              onDeleteCommunityReport={(id) => void cloud.removeReport(id)}
              onInspectPattern={(pattern) => {
                setInputValue(pattern);
                setMode('auto');
                setActiveView('checker');
                runCheck(pattern, 'auto', 'unknown');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'tools' && (
            <SafetyToolsView
              watchlist={effectiveWatchlist}
              onSendToChecker={(val) => {
                setInputValue(val);
                setMode('auto');
                setActiveView('checker');
                runCheck(val, 'auto', 'unknown');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNotify={notify}
            />
          )}

          {activeView === 'emergency' && (
            <EmergencyCardView trustedContacts={effectiveContacts} />
          )}

          {activeView === 'recovery' && (
            <RecoveryTrackerView
              state={recoveryState}
              onChange={setRecoveryState}
              onNotify={notify}
            />
          )}

          {activeView === 'drill' && <ScamDrillView language={language} />}

          {activeView === 'log' && (
            <CheckLogView
              entries={history}
              onReopen={handleReopenLog}
              onDelete={handleDeleteLog}
              onClearAll={handleClearLog}
              onGoToChecker={() => setActiveView('checker')}
              onNotify={notify}
            />
          )}

          {activeView === 'watchlist' && (
            <WatchlistView
              entries={effectiveWatchlist}
              onAdd={handleManualAddWatchlist}
              onImportEntries={handleImportWatchlist}
              onToggleStatus={handleToggleWatchlistStatus}
              onDelete={handleDeleteWatchlist}
              onCheckNow={handleTestWatchlistEntry}
              onNotify={notify}
            />
          )}

          {activeView === 'family' && (
            <FamilyDashboardView
              householdName={householdName}
              onHouseholdNameChange={setHouseholdName}
              onCommitHouseholdName={(nextName) => {
                if (
                  isCloudHouseholdActive &&
                  cloud.activeHouseholdMeta?.ownerId === cloud.user?.uid &&
                  nextName.trim()
                ) {
                  void cloud.renameHousehold(nextName);
                }
              }}
              contacts={effectiveContacts}
              onAddContact={handleAddContact}
              onDeleteContact={handleDeleteContact}
              watchlist={effectiveWatchlist}
              history={history}
              reviewedIds={reviewedAlertIds}
              onToggleReviewed={(id) => {
                setReviewedAlertIds((prev) =>
                  prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]
                );
              }}
              onBlockIdentifier={(val, type, label) => {
                const res = handleManualAddWatchlist({
                  value: val,
                  entityType: type,
                  status: 'blocked',
                  label,
                  notes: 'Blocked from Family Safety Dashboard.',
                });
                if (res.error) notify(res.error);
              }}
              onImportHousehold={({ householdName: nextName, contacts: impContacts, watchlist: impWl }) => {
                if (nextName) setHouseholdName(nextName);
                const existingPhones = new Set(
                  effectiveContacts.map((c) => `${c.name.toLowerCase()}:${c.phone.trim()}`)
                );
                const newContacts = impContacts.filter((c) => {
                  const key = `${c.name.toLowerCase()}:${c.phone.trim()}`;
                  if (existingPhones.has(key)) return false;
                  existingPhones.add(key);
                  return true;
                });
                if (newContacts.length > 0) {
                  if (isCloudHouseholdActive) {
                    newContacts.slice(0, 15).forEach((ct) => {
                      void cloud.addContact(ct);
                    });
                  } else {
                    setTrustedContacts((prev) => [...prev, ...newContacts]);
                  }
                }
                const watchlistAdded = handleImportWatchlist(impWl);
                return { contactsAdded: newContacts.length, watchlistAdded };
              }}
              onNotify={notify}
              cloudUserEmail={cloud.user?.email || null}
              cloudAuthBusy={cloud.authBusy}
              onCloudSignIn={() => void cloud.signIn()}
              onCloudSignOut={() => void cloud.signOutUser()}
              cloudHouseholdLinks={cloud.householdLinks}
              activeHouseholdMeta={cloud.activeHouseholdMeta}
              cloudMembers={cloud.cloudMembers}
              cloudAlerts={cloud.cloudAlerts}
              cloudHouseholdBusy={cloud.householdBusy}
              cloudHouseholdError={cloud.householdError}
              onCreateCloudHousehold={(name) => void cloud.createHousehold(name)}
              onJoinCloudHousehold={(code) => void cloud.joinHousehold(code)}
              onSwitchCloudHousehold={(id) => cloud.setActiveHouseholdId(id)}
              onToggleCloudAlertReviewed={(alertId, nextReviewed) =>
                void cloud.toggleAlertReviewed(alertId, nextReviewed)
              }
            />
          )}

          {activeView === 'guide' && (
            <ScamGuideView language={language} onTestPlaybook={handleTestPlaybook} />
          )}
        </main>
      </div>

      <PauseVerifyModal
        open={pauseModalOpen}
        result={currentResult}
        t={t}
        onClose={() => setPauseModalOpen(false)}
        onConfirmReviewed={() => {
          setPauseModalOpen(false);
          notify('Checklist completed. Stay cautious and confirm recipient name inside your bank app.');
        }}
      />

      <DisputePacketModal
        context={disputeContext}
        onClose={() => setDisputeContext(null)}
        onNotify={notify}
      />

      <FamilyAlertModal
        context={familyAlertContext}
        contacts={effectiveContacts}
        onAddContact={handleAddContact}
        onDeleteContact={handleDeleteContact}
        onClose={() => setFamilyAlertContext(null)}
        onNotify={notify}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-lg border border-[#101828] bg-[#101828] px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
