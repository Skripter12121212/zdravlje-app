import { useCallback, useEffect, useRef, type RefObject } from 'react';
import {
  findNodeHandle,
  Keyboard,
  UIManager,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
  type TextInputFocusEvent,
} from 'react-native';

const EXTRA_PADDING = 16;

/**
 * Drži fokusirano tekstualno polje iznad tipkovnice unutar zadanog ScrollViewa.
 *
 * Android edge-to-edge prozor se ne smanjuje sam od sebe kad se otvori tipkovnica. Pozicija polja
 * mjeri se preko UIManager.measureLayout RELATIVNO prema samom ScrollViewu (ne prema cijelom
 * ekranu) — ta vrijednost već uračunava trenutni scroll, pa pokazuje koliko polje trenutno strši
 * izvan vidljivog dijela ScrollViewa. Taj "višak" se onda doda na trenutni scroll offset.
 * (Prijašnja verzija je tu istu izmjerenu vrijednost tretirala kao apsolutnu poziciju u sadržaju,
 * pa je polje skakalo na vrh; druga verzija je mjerila apsolutnu poziciju na ekranu preko
 * UIManager.measure, čiji callback na pojedinim poljima/komponentama ne okida pouzdano, pa se
 * skrolanje uopće nije dogodilo.)
 *
 * Koristi se tako da se na ScrollView zalijepe vraćeni `onScroll`, `onLayout` i `scrollRef`, a na
 * svaki TextInput unutar njega vraćeni `onFocus`. Trenutna visina tipkovnice prati se preko
 * keyboardDidShow/keyboardDidHide, umjesto Keyboard.metrics(), jer se metrics() na Androidu
 * pokazao nepouzdanim (vraćao je nulu i kad je tipkovnica otvorena, pa se pomicanje gasilo).
 */
export function useKeyboardAwareScroll(scrollRef: RefObject<ScrollViewInstance | null>) {
  const scrollOffsetRef = useRef(0);
  const viewportHeightRef = useRef(0);
  const currentKeyboardHeightRef = useRef(0);
  const pendingInputHandleRef = useRef<number | null>(null);

  const adjustForInput = useCallback(
    (inputNodeHandle: number, keyboardHeight: number) => {
      if (keyboardHeight <= 0 || viewportHeightRef.current <= 0) return;
      const scrollNodeHandle = findNodeHandle(scrollRef.current);
      if (scrollNodeHandle == null) return;
      UIManager.measureLayout(
        inputNodeHandle,
        scrollNodeHandle,
        () => {},
        (_x, y, _width, height) => {
          const availableHeight = viewportHeightRef.current - keyboardHeight;
          const overlap = y + height - availableHeight + EXTRA_PADDING;
          if (overlap > 0) {
            scrollRef.current?.scrollTo({ y: scrollOffsetRef.current + overlap, animated: true });
          }
        }
      );
    },
    [scrollRef]
  );

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', (e) => {
      const keyboardHeight = e.endCoordinates?.height ?? 0;
      currentKeyboardHeightRef.current = keyboardHeight;
      const inputHandle = pendingInputHandleRef.current;
      pendingInputHandleRef.current = null;
      if (inputHandle == null) return;
      adjustForInput(inputHandle, keyboardHeight);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      currentKeyboardHeightRef.current = 0;
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [adjustForInput]);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
  }, []);

  const onLayout = useCallback((event: LayoutChangeEvent) => {
    viewportHeightRef.current = event.nativeEvent.layout.height;
  }, []);

  const onFocus = useCallback(
    (event: TextInputFocusEvent) => {
      const inputNodeHandle = findNodeHandle(event.target);
      if (inputNodeHandle == null) return;
      if (currentKeyboardHeightRef.current > 0) {
        // Tipkovnica je već otvorena (prelazak na drugo polje) — nema novog keyboardDidShow pa se
        // pomak radi odmah sa zadnjom poznatom visinom tipkovnice.
        adjustForInput(inputNodeHandle, currentKeyboardHeightRef.current);
      } else {
        // Tipkovnica se tek otvara — pričekaj keyboardDidShow da dobijemo stvarnu visinu.
        pendingInputHandleRef.current = inputNodeHandle;
      }
    },
    [adjustForInput]
  );

  return { onFocus, onScroll, onLayout };
}
