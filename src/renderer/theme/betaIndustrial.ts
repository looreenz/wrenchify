import type { GlobalThemeOverrides } from 'naive-ui'

/**
 * Naive UI GlobalThemeOverrides for the Beta Industrial theme (professional redesign).
 *
 * Same palette as before (navy surfaces + Beta Orange), with calmer borders,
 * Inter / JetBrains Mono, 40px controls and orange reserved for primary actions.
 *
 * Uses literal hex values (not CSS variables) because Naive UI's
 * GlobalThemeOverrides object doesn't resolve var() references.
 */
const FONT_SANS = "'Inter Variable', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
const FONT_MONO = "'JetBrains Mono Variable', ui-monospace, 'SF Mono', Monaco, 'Cascadia Code', monospace"

export const betaIndustrialOverrides: GlobalThemeOverrides = {
  common: {
    primaryColor: '#ff6b00',
    primaryColorHover: '#ff8533',
    primaryColorPressed: '#e05e00',
    primaryColorSuppl: '#ff8533',

    infoColor: '#b9c7e0',
    infoColorHover: '#d5e3fd',
    infoColorPressed: '#94a3c2',
    infoColorSuppl: '#d5e3fd',

    errorColor: '#ffb4ab',
    warningColor: '#fde047',
    successColor: '#4ade80',

    textColorBase: '#dae2fd',
    textColor1: '#dae2fd',
    textColor2: '#b9c7e0',
    textColor3: '#8f9bb8',
    placeholderColor: '#6b7896',

    bodyColor: '#0b1326',
    cardColor: '#131b2e',
    modalColor: '#131b2e',
    popoverColor: '#171f33',
    tableColor: '#131b2e',
    inputColor: '#0b1326',
    actionColor: '#171f33',
    tagColor: '#222a3d',

    hoverColor: 'rgba(185, 199, 224, 0.06)',
    borderColor: '#2d3449',
    dividerColor: '#1f2940',

    borderRadius: '8px',
    borderRadiusSmall: '6px',

    fontFamily: FONT_SANS,
    fontFamilyMono: FONT_MONO,
    fontSize: '14px',
    fontSizeMedium: '14px',

    heightMedium: '40px',
    heightLarge: '44px'
  },

  Button: {
    fontWeight: '500',
    fontWeightStrong: '600',
    // Dark text on orange: white on #ff6b00 fails contrast
    textColorPrimary: '#0b1326',
    textColorHoverPrimary: '#0b1326',
    textColorPressedPrimary: '#0b1326',
    textColorFocusPrimary: '#0b1326',
    textColorSuccess: '#0b1326',
    textColorHoverSuccess: '#0b1326',
    textColorPressedSuccess: '#0b1326',
    textColorFocusSuccess: '#0b1326',
    textColorInfo: '#0b1326',
    textColorHoverInfo: '#0b1326',
    textColorPressedInfo: '#0b1326',
    textColorFocusInfo: '#0b1326'
  },

  Card: {
    borderColor: '#1f2940',
    borderRadius: '12px',
    titleFontSizeMedium: '16px',
    titleFontWeight: '600'
  },

  DataTable: {
    thColor: '#171f33',
    thColorHover: '#1b2439',
    tdColor: '#131b2e',
    tdColorHover: '#1b2439',
    thTextColor: '#8f9bb8',
    tdTextColor: '#dae2fd',
    thFontWeight: '500',
    borderColor: '#1f2940',
    borderRadius: '12px'
  },

  Input: {
    color: '#0b1326',
    colorFocus: '#0b1326',
    border: '1px solid #2d3449',
    borderHover: '1px solid #3c4a5e',
    borderFocus: '1px solid #ff6b00',
    boxShadowFocus: '0 0 0 3px rgba(255, 107, 0, 0.18)'
  },

  Menu: {
    color: '#060e20',
    borderRadius: '8px',
    itemHeight: '40px',
    itemColorHover: '#131b2e',
    itemColorActive: '#171f33',
    itemColorActiveHover: '#1b2439',
    itemColorActiveCollapsed: '#171f33',
    itemTextColor: '#b9c7e0',
    itemTextColorHover: '#dae2fd',
    itemTextColorActive: '#dae2fd',
    itemTextColorActiveHover: '#dae2fd',
    itemIconColor: '#b9c7e0',
    itemIconColorHover: '#dae2fd',
    itemIconColorActive: '#ff6b00',
    itemIconColorActiveHover: '#ff6b00',
    itemIconColorCollapsed: '#b9c7e0'
  },

  Layout: {
    color: '#0b1326',
    siderColor: '#060e20',
    siderBorderColor: '#1c2540'
  },

  Tag: {
    borderRadius: '12px'
  }
}
