import React from 'react';
import { Doc, Node } from './schema';
import { compileDocumentCss } from './compile-css';
import { ArrowRight, ExternalLink, Phone, Mail, MapPin, MessageCircle } from 'lucide-react';

export interface RenderDocProps {
  doc: Doc;
  pageId?: string;
  mode?: 'published' | 'editor';
  activeBreakpoint?: 'mobile' | 'tablet' | 'desktop';
}

export function RenderDoc({
  doc,
  pageId,
  mode = 'published',
  activeBreakpoint = 'mobile',
}: RenderDocProps) {
  const css = React.useMemo(() => compileDocumentCss(doc), [doc]);

  const renderNode = (nodeId: string): React.ReactNode => {
    const node = doc.nodes[nodeId];
    if (!node) return null;

    const className = `n_${node.id}`;
    const props = node.props || {};

    switch (node.type) {
      case 'section':
        return (
          <section key={node.id} id={props.anchorId as string} className={className} style={{ marginLeft: 'auto', marginRight: 'auto' }}>
            {node.children.map(renderNode)}
          </section>
        );

      case 'stack':
      case 'grid':
      case 'free':
      case 'card':
        return (
          <div key={node.id} className={className} data-node-type={node.type}>
            {node.children.map(renderNode)}
          </div>
        );

      case 'heading': {
        const level = (props.level as number) || 1;
        const text = (props.text as string) || '';
        if (level === 2) return <h2 key={node.id} className={className}>{text}</h2>;
        if (level === 3) return <h3 key={node.id} className={className}>{text}</h3>;
        return <h1 key={node.id} className={className}>{text}</h1>;
      }

      case 'text':
        return (
          <p key={node.id} className={className}>
            {(props.text as string) || ''}
          </p>
        );

      case 'badge':
        return (
          <span key={node.id} className={className}>
            {(props.text as string) || ''}
          </span>
        );

      case 'button': {
        const isDestination = props.bind === 'destination';
        const rawTargetUrl = isDestination ? doc.destination.url : (props.bind as string) || doc.destination.url;
        const clickUrl = pageId && mode === 'published' ? `/r/${pageId}/${node.id}` : rawTargetUrl;
        const label = (props.label as string) || 'Click Here';

        if (mode === 'editor') {
          return (
            <div key={node.id} className={className} role="button" aria-disabled="true">
              <span data-subpart="label">{label}</span>
              <span data-subpart="icon" style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '8px' }}>
                <ArrowRight className="w-4 h-4 opacity-80" />
              </span>
            </div>
          );
        }

        return (
          <a
            key={node.id}
            href={clickUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
          >
            <span data-subpart="label">{label}</span>
            <span data-subpart="icon" style={{ display: 'inline-flex', alignItems: 'center', marginLeft: '8px' }}>
              <ArrowRight className="w-4 h-4 opacity-80" />
            </span>
          </a>
        );
      }

      case 'linkRow': {
        const label = (props.label as string) || '';
        const subtitle = props.subtitle as string | undefined;
        const href = (props.href as string) || '#';
        const clickUrl = pageId && mode === 'published' ? `/r/${pageId}/${node.id}` : href;

        return (
          <a
            key={node.id}
            href={mode === 'editor' ? undefined : clickUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
            data-dqr-type="linkRow"
          >
            <div style={{ display: 'flex', flexDirection: 'column', paddingRight: '8px', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0, flex: '1 1 auto' }}>
              <span data-subpart="label">{label}</span>
              {subtitle && <span data-subpart="subtitle">{subtitle}</span>}
            </div>
            <span data-subpart="icon">
              <ExternalLink className="w-4 h-4 opacity-50 flex-shrink-0" style={{ width: '16px', height: '16px', opacity: 0.5, flexShrink: 0 }} />
            </span>
          </a>
        );
      }

      case 'priceItem': {
        const name = (props.name as string) || '';
        const price = props.price as string | undefined;
        const desc = props.desc as string | undefined;

        return (
          <div key={node.id} className={className} data-dqr-type="priceItem">
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px 12px', width: '100%', minWidth: 0 }}>
              <span data-subpart="name">
                {name}
              </span>
              {price && (
                <span data-subpart="price">
                  {price}
                </span>
              )}
            </div>
            {desc && (
              <p data-subpart="desc">
                {desc}
              </p>
            )}
          </div>
        );
      }

      case 'image': {
        const alt = (props.alt as string) || '';
        const src = (props.urlFallback as string) || (props.mediaId ? `/api/media/${props.mediaId}` : '');
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={node.id}
            src={src}
            alt={alt}
            className={className}
            loading="lazy"
          />
        );
      }

      case 'contact': {
        const phone = props.phone as string | undefined;
        const email = props.email as string | undefined;
        const whatsapp = props.whatsapp as string | undefined;
        const address = props.address as string | undefined;

        return (
          <div key={node.id} className={className}>
            {phone && (
              <a
                data-subpart="phone"
                href={mode === 'editor' ? undefined : `tel:${phone}`}
                className="flex items-center gap-2 text-[13px] opacity-80 hover:opacity-100 transition-opacity"
              >
                <span data-subpart="phone-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <Phone className="w-3.5 h-3.5" />
                </span>
                <span>{phone}</span>
              </a>
            )}
            {email && (
              <a
                data-subpart="email"
                href={mode === 'editor' ? undefined : `mailto:${email}`}
                className="flex items-center gap-2 text-[13px] opacity-80 hover:opacity-100 transition-opacity"
              >
                <span data-subpart="email-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <Mail className="w-3.5 h-3.5" />
                </span>
                <span>{email}</span>
              </a>
            )}
            {whatsapp && (
              <a
                data-subpart="whatsapp"
                href={
                  mode === 'editor'
                    ? undefined
                    : `https://wa.me/${whatsapp.replace(/[^0-9]/g, '')}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-[13px] opacity-80 hover:opacity-100 transition-opacity"
              >
                <span data-subpart="whatsapp-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <MessageCircle className="w-3.5 h-3.5" />
                </span>
                <span>WhatsApp ({whatsapp})</span>
              </a>
            )}
            {address && (
              <div data-subpart="address" className="flex items-center gap-2 text-[13px] opacity-80">
                <span data-subpart="address-icon" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <MapPin className="w-3.5 h-3.5" />
                </span>
                <span>{address}</span>
              </div>
            )}
          </div>
        );
      }

      case 'divider':
        return <hr key={node.id} className={className} style={{ borderColor: 'var(--c-border)', borderTopWidth: '1px', width: '100%' }} />;

      case 'spacer': {
        const h = typeof props.height === 'number' ? props.height : 24;
        return <div key={node.id} className={className} style={{ height: `${h}px`, width: '100%', flexShrink: 0 }} />;
      }

      case 'testimonial': {
        const quote = (props.quote as string) || '';
        const name = (props.name as string) || '';
        const role = (props.role as string) || '';
        return (
          <div key={node.id} className={className} data-dqr-type="testimonial" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div data-subpart="stars">★★★★★</div>
            <p data-subpart="quote">
              &ldquo;{quote}&rdquo;
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', marginTop: '4px' }}>
              <span data-subpart="name">{name}</span>
              {role && <span data-subpart="role">{role}</span>}
            </div>
          </div>
        );
      }

      case 'accordion': {
        const items = Array.isArray(props.items)
          ? (props.items as Array<{ question: string; answer: string }>)
          : [];
        return (
          <div key={node.id} className={className} style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: '100%' }}>
            {items.map((item, idx) => (
              <details
                key={idx}
                open={idx === 0}
                style={{
                  border: '1px solid var(--c-border)',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  background: 'var(--c-surface)',
                }}
              >
                <summary data-subpart="question" style={{ fontWeight: 600, fontSize: '13.5px', cursor: 'pointer', listStyle: 'none' }}>
                  {item.question}
                </summary>
                <p data-subpart="answer" style={{ fontSize: '12.5px', opacity: 0.78, marginTop: '8px', marginBottom: 0, lineHeight: 1.5 }}>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        );
      }

      case 'social': {
        const links = Array.isArray(props.links)
          ? (props.links as Array<{ network: string; handle: string }>)
          : [];
        return (
          <div key={node.id} className={className} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
            {links.map((s, idx) => (
              <span
                key={idx}
                data-subpart="chip"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '999px',
                  border: '1px solid var(--c-border)',
                  background: 'var(--c-surface)',
                  fontSize: '12px',
                  fontWeight: 600,
                  textTransform: 'capitalize',
                }}
              >
                <span>{s.network}:</span>
                <span style={{ opacity: 0.8 }}>{s.handle}</span>
              </span>
            ))}
          </div>
        );
      }

      case 'qr':
        return (
          <div
            key={node.id}
            className={className}
            data-dqr-type="qr"
            style={{
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '14px',
              borderRadius: '14px',
              border: '1px solid var(--c-border)',
              background: '#ffffff',
              color: '#11140F',
              gap: '6px',
            }}
          >
            <div data-subpart="matrix">
              QR CODE
            </div>
            <span data-subpart="label">Scan Destination</span>
          </div>
        );

      case 'footer':
        return (
          <footer key={node.id} className={className} data-dqr-type="footer">
            <span data-subpart="text">Powered by DynamicQR</span>
          </footer>
        );

      default:
        return (
          <div key={node.id} className={className}>
            {node.children.map(renderNode)}
          </div>
        );
    }
  };

  return (
    <div
      className="builder-canvas-wrapper w-full min-h-screen flex flex-col items-center justify-start"
      style={{
        backgroundColor: doc.tokens.colors.bg,
        color: doc.tokens.colors.fg,
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: css }} />
      {renderNode(doc.root)}
    </div>
  );
}
