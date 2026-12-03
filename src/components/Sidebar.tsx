import React, { useMemo, useState } from 'react';
import {
  Building2,
  Languages,
  MessageSquarePlus,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { Translations, UiLang } from '../i18n';
import type { ConversationSummary, PrimarySpace } from '../types';
import { MysanOfficialLogo } from './BrandLogo';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activeSpace: PrimarySpace;
  onChangeSpace: (space: PrimarySpace) => void;
  uiLang: UiLang;
  onChangeLang: (lang: UiLang) => void;
  t: Translations;
  companyName: string;
  signature: string;
  companyAddress: string;
  companyRccm: string;
  companyNinea: string;
  version: string;
  translatorEnabled: boolean;
  conversations: ConversationSummary[];
  activeId: string | null;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onDeleteConversation: (id: string) => void;
  onOpenTranslator: () => void;
  onOpenAndroid: () => void;
  onOpenAdmin: () => void;
  onOpenClientPortal: () => void;
  clientSessionName?: string | null;
}

export const Sidebar: React.FC<SidebarProps> = ({
  open,
  onClose,
  activeSpace,
  onChangeSpace,
  uiLang,
  onChangeLang,
  t,
  companyName,
  signature,
  companyAddress,
  companyRccm,
  companyNinea,
  version,
  translatorEnabled,
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onDeleteConversation,
  onOpenTranslator,
  onOpenAndroid,
  onOpenAdmin,
  onOpenClientPortal,
  clientSessionName,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.preview.toLowerCase().includes(q)
    );
  }, [conversations, query]);

  const formatDate = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(uiLang === 'wo' ? 'fr-SN' : 'fr-FR', {
        day: '2-digit',
        month: 'short',
      }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/45 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[288px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 ease-out print:hidden lg:static lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Executive Brand Showcase Header with Official Logo */}
        <div className="relative shrink-0 border-b border-[#003580] bg-[#0044A0] text-white">
          <div className="flex items-start justify-between px-4 pt-3.5 pb-2">
            <div className="min-w-0 flex-1 pr-2">
              <div className="h-[104px] w-full overflow-hidden rounded-xl border border-white/15 bg-[#0044A0]">
                <MysanOfficialLogo className="h-full w-full p-1" />
              </div>
              <div className="mt-2 flex items-center justify-between text-[11px] text-blue-100/90">
                <span className="truncate font-semibold text-white">{signature}</span>
                <span className="shrink-0 font-mono text-[10px] text-[#FFA100]">v{version}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le menu"
              className="flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-xl text-blue-100 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="h-0.5 w-full bg-gradient-to-r from-[#FFA100] via-[#FFB833] to-[#0044A0]" />
        </div>

        {/* Two Primary Spaces + New Chat + Language Switcher */}
        <div className="space-y-3 border-b border-slate-200 p-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                onChangeSpace('ai');
                onClose();
              }}
              className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                activeSpace === 'ai'
                  ? 'bg-[#0044A0] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.spaceAi}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeSpace('btp');
                onClose();
              }}
              className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                activeSpace === 'btp'
                  ? 'bg-[#D97706] text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>{t.spaceBtp}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onChangeSpace('ai');
              onNewChat();
              onClose();
            }}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#0044A0]/20 bg-[#0044A0]/[0.06] px-4 py-2 text-xs font-semibold text-[#0044A0] transition-colors hover:bg-[#0044A0]/[0.12]"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span className="whitespace-nowrap">{t.newChat}</span>
          </button>

          <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onChangeLang('fr')}
              className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                uiLang === 'fr'
                  ? 'bg-white text-[#0044A0] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Français
            </button>
            <button
              type="button"
              onClick={() => onChangeLang('wo')}
              className={`min-h-[34px] rounded-lg text-xs font-semibold transition-colors ${
                uiLang === 'wo'
                  ? 'bg-white text-[#0044A0] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Wolof
            </button>
          </div>
        </div>

        {/* Conversation History */}
        <div className="flex flex-1 flex-col overflow-hidden px-3 pt-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <span className="text-xs font-semibold text-slate-500">{t.history}</span>
            <span className="text-xs font-medium text-slate-400 tabular-nums">
              {conversations.length}
            </span>
          </div>

          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.searchHistory}
              className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-[#0044A0] focus:bg-white"
            />
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto pb-3">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-center text-xs leading-relaxed text-slate-400">
                {t.noHistory}
              </p>
            ) : (
              filtered.map((conv) => {
                const isActive = conv.id === activeId && activeSpace === 'ai';
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center gap-1 rounded-xl border px-2.5 py-2 transition-colors ${
                      isActive
                        ? 'border-[#0044A0]/25 bg-[#0044A0]/[0.06] text-[#06204C]'
                        : 'border-transparent text-slate-700 hover:bg-slate-100/80'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeSpace('ai');
                        onSelectConversation(conv.id);
                        onClose();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-[13px] font-semibold">{conv.title}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                        <span>{formatDate(conv.updatedAt)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{conv.messageCount} msg</span>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conv.id);
                      }}
                      aria-label={t.deleteConfirm}
                      className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Tools & Official Enterprise Footer */}
        <div className="space-y-1.5 border-t border-slate-200 bg-slate-50/70 p-3">
          {translatorEnabled && (
            <button
              type="button"
              onClick={() => {
                onOpenTranslator();
                onClose();
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-left text-xs font-semibold text-slate-700 transition-colors hover:border-[#0044A0]/40 hover:text-[#0044A0]"
            >
              <Languages className="h-4 w-4 shrink-0 text-[#0044A0]" />
              <span className="truncate">{t.translatorTool}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onOpenClientPortal();
              onClose();
            }}
            className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border px-3 text-left text-xs font-semibold transition-colors ${
              clientSessionName
                ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'border-[#0044A0]/20 bg-[#0044A0]/[0.05] text-[#0044A0] hover:bg-[#0044A0]/[0.10]'
            }`}
          >
            <UserCheck className="h-4 w-4 shrink-0 text-[#0044A0]" />
            <span className="truncate">
              {clientSessionName ? `Espace Client (${clientSessionName})` : 'Espace Client Sécurisé'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAdmin();
              onClose();
            }}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 text-left text-xs font-semibold text-slate-700 transition-colors hover:border-[#0044A0]/40 hover:text-[#0044A0]"
          >
            <Settings className="h-4 w-4 shrink-0 text-slate-600" />
            <span className="truncate">{t.adminTool}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onOpenAndroid();
              onClose();
            }}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl border border-amber-300/70 bg-amber-50/70 px-3 text-left text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100"
          >
            <Smartphone className="h-4 w-4 shrink-0 text-[#D97706]" />
            <span className="truncate">{t.androidTool}</span>
          </button>

          <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#0044A0]" />
              <span>{t.securityNoteTitle}</span>
            </div>
            <div className="mt-1 truncate text-[11px] font-bold text-[#0044A0]">
              {companyName}
            </div>
            <div className="mt-0.5 truncate text-[10px] text-slate-500">
              {companyAddress} · RCCM {companyRccm} · NINEA {companyNinea}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
