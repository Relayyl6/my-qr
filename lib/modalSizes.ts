/**
 * Unified modal container width scale across DynamicQR.
 * Use semantic tiers instead of ad-hoc `max-w-*` classes so modals feel cohesive across every tool.
 */
export const MODAL_SIZES = {
  /** Confirmations, delete prompts, quick 1-field inputs */
  compact: 'max-w-md w-full',
  /** Focused single-column dialogs & light editors */
  standard: 'max-w-2xl w-full',
  /** Multi-control workspaces (QR Art Studio, Scan Analytics, Export Customizer) */
  wide: 'max-w-4xl w-full',
  /** Full side-by-side studios (Smart Router & Schedule Matrix, Prompt-to-Page, Print Studio) */
  studio: 'max-w-6xl w-full',
} as const;

export type ModalSize = keyof typeof MODAL_SIZES;
