import { StyleSheet } from 'react-native';
import { colors, fonts, type } from '@/theme';

/** Text styles shared by every screen. */
export const t = StyleSheet.create({
  display: { fontFamily: fonts.serifRegular, fontSize: type.display, lineHeight: type.display * 1.15, color: colors.text },
  title: { fontFamily: fonts.serifRegular, fontSize: type.title, lineHeight: type.title * 1.18, color: colors.text },
  heading: { fontFamily: fonts.serifRegular, fontSize: type.heading, lineHeight: type.heading * 1.25, color: colors.text },
  bodyLarge: { fontFamily: fonts.body, fontSize: type.bodyLarge, lineHeight: 24, color: colors.text },
  body: { fontFamily: fonts.body, fontSize: type.body, lineHeight: 22, color: colors.text },
  bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: type.body, lineHeight: 22, color: colors.text },
  secondary: { fontFamily: fonts.body, fontSize: type.body, lineHeight: 22, color: colors.textSecondary },
  lead: { fontFamily: fonts.body, fontSize: type.body, lineHeight: 23, color: colors.textSecondary },
  /** Text inside an InfoBox. */
  note: { fontFamily: fonts.body, fontSize: type.small, lineHeight: 22, color: colors.text },
  noteStrong: { fontFamily: fonts.bodySemiBold, fontSize: type.small, lineHeight: 22, color: colors.text },
  label: { fontFamily: fonts.bodySemiBold, fontSize: type.body, color: colors.text },
  caption: { fontFamily: fonts.body, fontSize: type.caption + 1, lineHeight: 20, color: colors.textSecondary },
  /** Uppercase section label ("YOUR MAIN FOUR"). */
  section: { fontFamily: fonts.bodySemiBold, fontSize: type.caption, letterSpacing: 0.8, color: colors.textSecondary, textTransform: 'uppercase', marginTop: 8 },
  center: { textAlign: 'center' },
});
