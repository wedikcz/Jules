import { BillingLedgerEntry, ComputeMode } from './contracts';

export const VM_RATE_PER_SECOND_USD: Record<ComputeMode, number> = {
  ephemeral: 0.00018, // ~$0.65 / hr Firecracker microVM
  persistent: 0.00042, // ~$1.51 / hr 24/7 Cloud Computer + R2 snapshot volume
};

export const MEDIA_ADDON_RATE_USD: Record<string, number> = {
  remotion_render: 0.08,
  weasyprint_pdf: 0.01,
  fal_image_gen: 0.035,
  marp_slides: 0.005,
};

export function computeVmChargeUsd(mode: ComputeMode, computeSeconds: number): number {
  if (computeSeconds < 0) {
    throw new Error('computeSeconds cannot be negative');
  }
  return Number((computeSeconds * VM_RATE_PER_SECOND_USD[mode]).toFixed(6));
}

export class DualBillingLedger {
  private readonly entries: BillingLedgerEntry[] = [];
  private availableCreditsUsd: number;
  private reservedCreditsUsd = 0;

  constructor(initialCreditsUsd = 100, initialEntries: BillingLedgerEntry[] = []) {
    this.availableCreditsUsd = initialCreditsUsd;
    this.entries = [...initialEntries];
  }

  reserveCredits(amountUsd: number): boolean {
    if (amountUsd <= 0) return true;
    if (this.availableCreditsUsd - this.reservedCreditsUsd < amountUsd) {
      return false;
    }
    this.reservedCreditsUsd = Number((this.reservedCreditsUsd + amountUsd).toFixed(6));
    return true;
  }

  recordEntry(entry: BillingLedgerEntry): void {
    this.entries.push(entry);
    this.availableCreditsUsd = Number(Math.max(0, this.availableCreditsUsd - entry.amountUsd).toFixed(6));
    this.reservedCreditsUsd = Number(Math.max(0, this.reservedCreditsUsd - entry.amountUsd).toFixed(6));
  }

  getEntries(taskId?: string): BillingLedgerEntry[] {
    if (!taskId) return [...this.entries];
    return this.entries.filter((e) => e.taskId === taskId);
  }

  getSummary(taskId?: string): {
    totalUsd: number;
    llmUsd: number;
    vmUsd: number;
    mediaUsd: number;
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalCachedTokens: number;
    totalComputeSeconds: number;
    availableCreditsUsd: number;
    reservedCreditsUsd: number;
  } {
    const scoped = this.getEntries(taskId);
    let llmUsd = 0;
    let vmUsd = 0;
    let mediaUsd = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalCachedTokens = 0;
    let totalComputeSeconds = 0;

    for (const item of scoped) {
      if (item.chargeType === 'llm_tokens') llmUsd += item.amountUsd;
      else if (item.chargeType === 'media_gateway') mediaUsd += item.amountUsd;
      else vmUsd += item.amountUsd;

      totalPromptTokens += item.promptTokens;
      totalCompletionTokens += item.completionTokens;
      totalCachedTokens += item.cachedTokens;
      totalComputeSeconds += item.computeSeconds;
    }

    const totalUsd = Number((llmUsd + vmUsd + mediaUsd).toFixed(6));
    return {
      totalUsd,
      llmUsd: Number(llmUsd.toFixed(6)),
      vmUsd: Number(vmUsd.toFixed(6)),
      mediaUsd: Number(mediaUsd.toFixed(6)),
      totalPromptTokens,
      totalCompletionTokens,
      totalCachedTokens,
      totalComputeSeconds: Number(totalComputeSeconds.toFixed(2)),
      availableCreditsUsd: this.availableCreditsUsd,
      reservedCreditsUsd: this.reservedCreditsUsd,
    };
  }
}
