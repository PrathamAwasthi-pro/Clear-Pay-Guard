import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Link2,
  MessageSquareText,
  PhoneCall,
  QrCode,
  ShieldAlert,
} from 'lucide-react';
import type { DetectedType, RiskLevel, SignalSeverity } from '../types/fraud';

export const RISK_META: Record<
  RiskLevel,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    barClass: string;
    Icon: typeof CheckCircle2;
  }
> = {
  low: {
    label: 'Low Risk',
    shortLabel: 'Low',
    textClass: 'text-[#15803D]',
    bgClass: 'bg-[#F0FDF4]',
    borderClass: 'border-[#BBF7D0]',
    barClass: 'bg-[#15803D]',
    Icon: CheckCircle2,
  },
  caution: {
    label: 'Caution',
    shortLabel: 'Caution',
    textClass: 'text-[#B45309]',
    bgClass: 'bg-[#FFFBEB]',
    borderClass: 'border-[#FDE68A]',
    barClass: 'bg-[#D97706]',
    Icon: AlertTriangle,
  },
  high: {
    label: 'High Risk',
    shortLabel: 'High',
    textClass: 'text-[#B91C1C]',
    bgClass: 'bg-[#FEF2F2]',
    borderClass: 'border-[#FECACA]',
    barClass: 'bg-[#DC2626]',
    Icon: ShieldAlert,
  },
  critical: {
    label: 'Critical Scam Signal',
    shortLabel: 'Critical',
    textClass: 'text-[#991B1B]',
    bgClass: 'bg-[#FEE2E2]',
    borderClass: 'border-[#FCA5A5]',
    barClass: 'bg-[#991B1B]',
    Icon: AlertOctagon,
  },
};

export const SEVERITY_META: Record<
  SignalSeverity,
  { label: string; textClass: string; Icon: typeof CheckCircle2 }
> = {
  critical: { label: 'Critical', textClass: 'text-[#991B1B]', Icon: AlertOctagon },
  high: { label: 'High', textClass: 'text-[#B91C1C]', Icon: ShieldAlert },
  warning: { label: 'Warning', textClass: 'text-[#B45309]', Icon: AlertTriangle },
  info: { label: 'Note', textClass: 'text-[#475467]', Icon: CheckCircle2 },
};

export const TYPE_META: Record<
  DetectedType,
  { label: string; Icon: typeof QrCode }
> = {
  upi: { label: 'UPI Link / ID', Icon: QrCode },
  call: { label: 'Phone Call', Icon: PhoneCall },
  message: { label: 'Message / Script', Icon: MessageSquareText },
  url: { label: 'Web Link', Icon: Link2 },
};

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
