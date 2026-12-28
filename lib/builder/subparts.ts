import type { Node, NodeType } from './schema';

export interface SubpartMeta {
  key: string;
  label: string;
  propKey?: string;
}

/**
 * Canonical atomic sub-element definitions for composite nodes so
 * Layers, CanvasOverlay, and RightInspector all expose the very lowest
 * editable elements inside any component.
 */
export const NODE_SUBPARTS: Partial<Record<NodeType, SubpartMeta[]>> = {
  priceItem: [
    { key: 'name', label: 'Title', propKey: 'name' },
    { key: 'price', label: 'Price Badge', propKey: 'price' },
    { key: 'desc', label: 'Description', propKey: 'desc' },
  ],
  contact: [
    { key: 'phone-icon', label: 'Phone Icon' },
    { key: 'phone', label: 'Phone Row', propKey: 'phone' },
    { key: 'email-icon', label: 'Email Icon' },
    { key: 'email', label: 'Email Row', propKey: 'email' },
    { key: 'whatsapp-icon', label: 'WhatsApp Icon' },
    { key: 'whatsapp', label: 'WhatsApp Row', propKey: 'whatsapp' },
    { key: 'address-icon', label: 'Address Icon' },
    { key: 'address', label: 'Address Row', propKey: 'address' },
  ],
  button: [
    { key: 'label', label: 'Button Label', propKey: 'label' },
    { key: 'icon', label: 'Arrow Icon' },
  ],
  linkRow: [
    { key: 'label', label: 'Link Label', propKey: 'label' },
    { key: 'subtitle', label: 'Subtitle', propKey: 'subtitle' },
    { key: 'icon', label: 'External Icon' },
  ],
  testimonial: [
    { key: 'stars', label: 'Star Row' },
    { key: 'quote', label: 'Quote Text', propKey: 'quote' },
    { key: 'name', label: 'Author Name', propKey: 'name' },
    { key: 'role', label: 'Author Role', propKey: 'role' },
  ],
  qr: [
    { key: 'matrix', label: 'QR Box' },
    { key: 'label', label: 'Caption Text' },
  ],
  footer: [
    { key: 'text', label: 'Footer Text' },
  ],
  social: [
    { key: 'chip', label: 'Social Chips' },
  ],
  accordion: [
    { key: 'question', label: 'Questions' },
    { key: 'answer', label: 'Answers' },
  ],
};

export function getVisibleSubparts(node: Node): SubpartMeta[] {
  const base = NODE_SUBPARTS[node.type];
  if (!base) return [];
  const props = node.props || {};
  return base.filter((sp) => {
    if (node.type === 'contact') {
      if (sp.key === 'phone' || sp.key === 'phone-icon') return Boolean(props.phone);
      if (sp.key === 'email' || sp.key === 'email-icon') return Boolean(props.email);
      if (sp.key === 'whatsapp' || sp.key === 'whatsapp-icon') return Boolean(props.whatsapp);
      if (sp.key === 'address' || sp.key === 'address-icon') return Boolean(props.address);
    }
    if (node.type === 'priceItem') {
      if (sp.key === 'price') return Boolean(props.price);
      if (sp.key === 'desc') return Boolean(props.desc);
    }
    if (node.type === 'linkRow' && sp.key === 'subtitle') {
      return Boolean(props.subtitle);
    }
    if (node.type === 'testimonial' && sp.key === 'role') {
      return Boolean(props.role);
    }
    return true;
  });
}

export function getSubpartLabel(nodeType: NodeType, subpartKey: string): string {
  return NODE_SUBPARTS[nodeType]?.find((s) => s.key === subpartKey)?.label || subpartKey;
}
