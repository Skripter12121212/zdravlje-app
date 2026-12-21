import { findNodeHandle, UIManager, type ScrollViewInstance, type TextInputFocusEvent } from 'react-native';

/**
 * Scrolla fokusirano tekstualno polje iznad tipkovnice unutar zadanog ScrollViewa (polja niže na
 * ekranu inače ostanu skrivena iza tipkovnice jer Android edge-to-edge prozor više ne smanjuje
 * sadržaj sam od sebe). Pozovi je iz onFocus handlera: onFocus={(e) => scrollFieldIntoView(ref.current, e)}.
 */
export function scrollFieldIntoView(
  scrollResponder: ScrollViewInstance | null,
  event: TextInputFocusEvent,
  extraOffset = 24
): void {
  const scrollNodeHandle = scrollResponder && findNodeHandle(scrollResponder);
  const inputNodeHandle = findNodeHandle(event.target);
  if (!scrollNodeHandle || !inputNodeHandle) return;

  requestAnimationFrame(() => {
    UIManager.measureLayout(
      inputNodeHandle,
      scrollNodeHandle,
      () => {},
      (_x: number, y: number) => {
        scrollResponder?.scrollTo({ y: Math.max(0, y - extraOffset), animated: true });
      }
    );
  });
}
