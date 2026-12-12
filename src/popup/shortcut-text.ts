export function shortcutText(shortcut: string | undefined): string {
  if (shortcut === undefined || shortcut === '') {
    return '단축키가 정해지지 않았어요. chrome://extensions/shortcuts에서 정할 수 있어요.';
  }
  return `단축키 ${shortcut}로도 켜고 끌 수 있어요.`;
}
