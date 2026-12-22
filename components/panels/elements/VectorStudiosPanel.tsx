import React, { useState } from 'react';
import {
  PROMO_BADGE_SHAPES,
  PROMO_BADGE_PALETTES,
  PromoBadgeShape,
  buildEditablePromoBadgeSvg,
} from '../../../services/scalableAssetsService';
import { buildQrSvg, formatQrPayload, QrMode, QrStyle } from '../../../utils/qrGenerator';
import { buildChartSvg, parseChartDataInput, ChartType } from '../../../utils/chartSvgGenerator';
import { svgToDataUrl } from './ElementsPanelPrimitives';

interface AddImageCallback {
  onAddImage: (url: string, name: string, width?: number, height?: number) => void;
}

interface BrandKitLike {
  colors?: string[];
}

export const PromoBadgeStudioView: React.FC<AddImageCallback> = React.memo(({ onAddImage }) => {
  const [badgeText, setBadgeText] = useState('50% OFF');
  const [badgeShape, setBadgeShape] = useState<PromoBadgeShape>('starburst');
  const [badgePaletteId, setBadgePaletteId] = useState(PROMO_BADGE_PALETTES[0].id);

  const activePalette = PROMO_BADGE_PALETTES.find((p) => p.id === badgePaletteId) || PROMO_BADGE_PALETTES[0];
  const liveSvg = buildEditablePromoBadgeSvg(badgeText, badgeShape, activePalette);
  const liveUrl = svgToDataUrl(liveSvg);

  return (
    <div className="flex flex-col gap-3">
      <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
          Editable Promo Badge Studio
        </span>
        <div className="w-full h-28 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-3">
          <img src={liveUrl} alt="Live Promo Badge Preview" className="max-w-full max-h-full object-contain" />
        </div>
        <input
          type="text"
          maxLength={18}
          value={badgeText}
          onChange={(e) => setBadgeText(e.target.value)}
          placeholder="50% OFF, NEW DROP..."
          className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-amber-400"
        />
        <div className="flex flex-wrap gap-1">
          {['50% OFF', 'NEW DROP', 'VIP ONLY', 'LIMITED', 'SOLD OUT', 'FREE'].map((preset) => (
            <button
              key={preset}
              onClick={() => setBadgeText(preset)}
              className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 text-[9px] font-bold text-gray-300 cursor-pointer"
            >
              {preset}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {PROMO_BADGE_SHAPES.map((sh) => (
            <button
              key={sh.id}
              onClick={() => setBadgeShape(sh.id)}
              className={`py-1 px-2 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                badgeShape === sh.id ? 'bg-amber-500 text-black' : 'bg-white/5 text-gray-400 hover:text-white'
              }`}
            >
              {sh.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {PROMO_BADGE_PALETTES.map((pal) => (
            <button
              key={pal.id}
              onClick={() => setBadgePaletteId(pal.id)}
              className={`px-2 py-1 rounded-lg text-[9px] font-bold border transition-all cursor-pointer ${
                badgePaletteId === pal.id ? 'border-white scale-105' : 'border-white/10 opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: pal.bg, color: pal.fg }}
            >
              {pal.label}
            </button>
          ))}
        </div>
        <button
          onClick={() => onAddImage(liveUrl, `Badge: ${badgeText || '50% OFF'}`, 280, 200)}
          className="w-full py-2 px-3 rounded-lg bg-accent hover:bg-accent/90 text-white text-xs font-bold transition-all cursor-pointer"
        >
          Add Badge to Canvas
        </button>
      </div>
    </div>
  );
});
PromoBadgeStudioView.displayName = 'PromoBadgeStudioView';

export const QrCodeStudioView: React.FC<AddImageCallback & { activeBrandKit: BrandKitLike | null }> = React.memo(
  ({ onAddImage, activeBrandKit }) => {
    const [qrMode, setQrMode] = useState<QrMode>('url');
    const [qrText, setQrText] = useState('https://kreathief.com');
    const [qrWhatsappNumber, setQrWhatsappNumber] = useState('+2348000000000');
    const [qrWhatsappMessage, setQrWhatsappMessage] = useState('Hi, I want to place an order');
    const [qrWifiSsid, setQrWifiSsid] = useState('StudioGuestWiFi');
    const [qrWifiPassword, setQrWifiPassword] = useState('');
    const [qrEmailAddress, setQrEmailAddress] = useState('hello@kreathief.com');
    const [qrEmailSubject, setQrEmailSubject] = useState('Design Inquiry');
    const [qrFgColor, setQrFgColor] = useState('#0B0D14');
    const [qrBgColor, setQrBgColor] = useState('#FFFFFF');
    const [qrStyle, setQrStyle] = useState<QrStyle>('rounded');
    const [qrCaption, setQrCaption] = useState('SCAN ME');

    const payload = formatQrPayload(qrMode, {
      text: qrText,
      whatsappNumber: qrWhatsappNumber,
      whatsappMessage: qrWhatsappMessage,
      wifiSsid: qrWifiSsid,
      wifiPassword: qrWifiPassword,
      emailAddress: qrEmailAddress,
      emailSubject: qrEmailSubject,
    });
    const liveQrSvg = buildQrSvg({
      data: payload,
      fgColor: qrFgColor,
      bgColor: qrBgColor,
      style: qrStyle,
      caption: qrCaption,
      ecc: 'M',
    });
    const liveQrUrl = svgToDataUrl(liveQrSvg);
    const hasCaption = Boolean(qrCaption.trim());

    return (
      <div className="flex flex-col gap-3">
        <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
              Branded QR Code Studio
            </span>
            {activeBrandKit && (activeBrandKit.colors?.length ?? 0) >= 2 && (
              <button
                type="button"
                onClick={() => {
                  setQrFgColor(activeBrandKit.colors?.[0] || '#0B0D14');
                  setQrBgColor('#FFFFFF');
                }}
                className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/10 text-zinc-200 hover:bg-white/20"
              >
                Sync Brand Color
              </button>
            )}
          </div>

          <div className="w-full h-36 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-2.5">
            <img src={liveQrUrl} alt="Live Vector QR Preview" className="max-w-full max-h-full object-contain" />
          </div>

          <div className="grid grid-cols-5 gap-1">
            {(
              [
                { id: 'url', label: 'URL' },
                { id: 'whatsapp', label: 'WhatsApp' },
                { id: 'wifi', label: 'Wi-Fi' },
                { id: 'email', label: 'Email' },
                { id: 'text', label: 'Text' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setQrMode(m.id)}
                className={`py-1 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                  qrMode === m.id ? 'bg-emerald-500 text-black' : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {qrMode === 'whatsapp' ? (
            <div className="space-y-2">
              <input
                type="text"
                value={qrWhatsappNumber}
                onChange={(e) => setQrWhatsappNumber(e.target.value)}
                placeholder="WhatsApp number (+23480...)"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={qrWhatsappMessage}
                onChange={(e) => setQrWhatsappMessage(e.target.value)}
                placeholder="Prefilled message (optional)"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          ) : qrMode === 'wifi' ? (
            <div className="space-y-2">
              <input
                type="text"
                value={qrWifiSsid}
                onChange={(e) => setQrWifiSsid(e.target.value)}
                placeholder="Wi-Fi Network Name (SSID)"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={qrWifiPassword}
                onChange={(e) => setQrWifiPassword(e.target.value)}
                placeholder="Password (leave blank if open)"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          ) : qrMode === 'email' ? (
            <div className="space-y-2">
              <input
                type="email"
                value={qrEmailAddress}
                onChange={(e) => setQrEmailAddress(e.target.value)}
                placeholder="recipient@domain.com"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={qrEmailSubject}
                onChange={(e) => setQrEmailSubject(e.target.value)}
                placeholder="Email subject"
                className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
          ) : (
            <input
              type="text"
              value={qrText}
              onChange={(e) => setQrText(e.target.value)}
              placeholder={qrMode === 'url' ? 'https://yourbrand.com' : 'Enter any text payload'}
              className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-emerald-400"
            />
          )}

          <div className="grid grid-cols-3 gap-1.5">
            {(['square', 'rounded', 'dots'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setQrStyle(st)}
                className={`py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                  qrStyle === st ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-1.5 text-[10px] text-gray-300 flex-1 bg-black/30 px-2 py-1 rounded-lg border border-white/10">
              <input
                type="color"
                value={qrFgColor}
                onChange={(e) => setQrFgColor(e.target.value)}
                className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
              />
              <span>Code Ink</span>
            </label>
            <label className="flex items-center gap-1.5 text-[10px] text-gray-300 flex-1 bg-black/30 px-2 py-1 rounded-lg border border-white/10">
              <input
                type="color"
                value={qrBgColor}
                onChange={(e) => setQrBgColor(e.target.value)}
                className="w-4 h-4 rounded cursor-pointer bg-transparent border-0"
              />
              <span>Card BG</span>
            </label>
          </div>

          <input
            type="text"
            maxLength={20}
            value={qrCaption}
            onChange={(e) => setQrCaption(e.target.value)}
            placeholder="Bottom badge caption (e.g. SCAN ME)"
            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-semibold text-white focus:outline-none focus:border-emerald-400"
          />

          <button
            type="button"
            onClick={() => onAddImage(liveQrUrl, `QR: ${qrMode.toUpperCase()}`, 320, hasCaption ? 364 : 320)}
            className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer"
          >
            Add Vector QR to Canvas
          </button>
        </div>
      </div>
    );
  }
);
QrCodeStudioView.displayName = 'QrCodeStudioView';

export const VectorChartStudioView: React.FC<AddImageCallback & { activeBrandKit: BrandKitLike | null }> = React.memo(
  ({ onAddImage, activeBrandKit }) => {
    const [chartType, setChartType] = useState<ChartType>('bar');
    const [chartTitle, setChartTitle] = useState('Quarterly Revenue Growth');
    const [chartDataRaw, setChartDataRaw] = useState('Q1: 42\nQ2: 68\nQ3: 84\nQ4: 112');
    const [chartTheme, setChartTheme] = useState<'dark' | 'light'>('dark');
    const [chartPalette, setChartPalette] = useState<string[]>(['#7C3AED', '#06B6D4', '#10B981', '#F59E0B', '#EC4899']);

    const parsedPoints = parseChartDataInput(chartDataRaw);
    const liveChartSvg = buildChartSvg({
      type: chartType,
      title: chartTitle,
      data: parsedPoints,
      colors: chartPalette,
      theme: chartTheme,
    });
    const liveChartUrl = svgToDataUrl(liveChartSvg);

    return (
      <div className="flex flex-col gap-3">
        <div className="p-3.5 rounded-xl bg-surface-dark-3 border border-white/10 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-wider text-zinc-200">
              Vector Chart &amp; KPI Studio
            </span>
            {activeBrandKit && (activeBrandKit.colors?.length ?? 0) >= 2 && (
              <button
                type="button"
                onClick={() => setChartPalette(activeBrandKit.colors || chartPalette)}
                className="text-[9px] font-bold px-2 py-0.5 rounded bg-white/10 text-zinc-200 hover:bg-white/20"
              >
                Sync Brand Colors
              </button>
            )}
          </div>

          <div className="w-full h-36 rounded-xl bg-black/40 border border-white/10 flex items-center justify-center p-2">
            <img
              src={liveChartUrl}
              alt="Live Vector Chart Preview"
              className="max-w-full max-h-full object-contain rounded"
            />
          </div>

          <div className="grid grid-cols-5 gap-1">
            {(
              [
                { id: 'bar', label: 'Bar' },
                { id: 'horizontal-bar', label: 'H-Bar' },
                { id: 'donut', label: 'Donut' },
                { id: 'line', label: 'Line' },
                { id: 'kpi-ring', label: 'KPI %' },
              ] as const
            ).map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => setChartType(ct.id)}
                className={`py-1 rounded-lg text-[9px] font-bold transition-all cursor-pointer ${
                  chartType === ct.id ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {ct.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={chartTitle}
            onChange={(e) => setChartTitle(e.target.value)}
            placeholder="Chart headline..."
            className="w-full px-3 py-1.5 rounded-lg bg-black/40 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-white/40"
          />

          <div>
            <span className="text-[9px] text-gray-400 uppercase font-bold block mb-1">
              Data Rows (Label: Value per line)
            </span>
            <textarea
              value={chartDataRaw}
              onChange={(e) => setChartDataRaw(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 rounded-lg bg-black/40 border border-white/15 text-xs font-mono text-gray-200 focus:outline-none focus:border-white/40 resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(['dark', 'light'] as const).map((th) => (
              <button
                key={th}
                type="button"
                onClick={() => setChartTheme(th)}
                className={`py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${
                  chartTheme === th ? 'bg-[#FAFAFA] text-[#0A0A0C]' : 'bg-white/5 text-gray-400 hover:text-white'
                }`}
              >
                {th} Card
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onAddImage(liveChartUrl, `Chart: ${chartTitle || chartType}`, 540, 360)}
            className="w-full py-2 px-3 rounded-lg bg-[#FAFAFA] hover:bg-white text-[#0A0A0C] text-xs font-bold transition-all cursor-pointer"
          >
            Add Vector Chart to Canvas
          </button>
        </div>
      </div>
    );
  }
);
VectorChartStudioView.displayName = 'VectorChartStudioView';
