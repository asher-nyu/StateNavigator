import { AfterViewInit, Component, ElementRef, HostListener, NgZone, OnDestroy } from '@angular/core';
import { DC_MARKER, FAVICON_SVG_DATA_URL, NON_CONTIGUOUS_PATH, STATE_PATHS } from './us-map.data';

type Cleanup = () => void;

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  readonly dcMarker = DC_MARKER;
  readonly faviconSvgDataUrl = FAVICON_SVG_DATA_URL;
  readonly nonContiguousPath = NON_CONTIGUOUS_PATH;
  readonly statePaths = STATE_PATHS;

  private readonly cleanups: Cleanup[] = [];
  private readonly isIE = typeof window !== 'undefined' && !!(window as Window & { MSStream?: unknown }).MSStream;
  private readonly isIOS = typeof navigator !== 'undefined' && /iPad|iPhone|iPod/.test(navigator.userAgent) && !this.isIE;

  constructor(
    private readonly host: ElementRef<HTMLElement>,
    private readonly ngZone: NgZone
  ) {}

  @HostListener('document:keydown', ['$event'])
  onDocumentKeydown(event: KeyboardEvent): void {
    const forbiddenKeys = ['+', '-'];
    const isCmdKey = event.metaKey || event.ctrlKey;

    if (isCmdKey && (forbiddenKeys.includes(event.key) || event.code === 'Equal' || event.code === 'Minus')) {
      event.preventDefault();
    }
  }

  ngAfterViewInit(): void {
    this.ngZone.runOutsideAngular(() => {
      const root = this.host.nativeElement;
      const infoBox = root.querySelector<HTMLElement>('#info-box');

      if (!infoBox) {
        return;
      }

      const mouseOver = (event: MouseEvent): void => {
        const element = this.getInteractiveMapElement(event, root);
        const id = element?.getAttribute('id');

        if (!element) {
          return;
        }

        if (id !== 'NonContiguous') {
          infoBox.style.display = 'block';
          infoBox.innerHTML = element.getAttribute('data-info') ?? '';
        }

        if (id === 'D.C.') {
          element.setAttribute('fill', 'var(--Hover)');
          element.style.cursor = 'pointer';
        }
      };

      const mouseOut = (event: MouseEvent): void => {
        const element = this.getInteractiveMapElement(event, root);

        if (!element) {
          return;
        }

        infoBox.style.display = 'none';

        if (element.getAttribute('id') === 'D.C.') {
          element.setAttribute('fill', 'var(--EASTERN)');
          element.style.cursor = 'default';
        }
      };

      root.addEventListener('mouseover', mouseOver);
      root.addEventListener('mouseout', mouseOut);
      this.cleanups.push(() => {
        root.removeEventListener('mouseover', mouseOver);
        root.removeEventListener('mouseout', mouseOut);
      });

      const mouseMove = (event: MouseEvent): void => {
        const margin = 12;
        const desiredTop = event.clientY - infoBox.offsetHeight - 18;
        const desiredLeft = event.clientX - infoBox.offsetWidth / 2;
        const maxTop = window.innerHeight - infoBox.offsetHeight - margin;
        const maxLeft = window.innerWidth - infoBox.offsetWidth - margin;

        infoBox.style.top = `${Math.max(margin, Math.min(desiredTop, maxTop))}px`;
        infoBox.style.left = `${Math.max(margin, Math.min(desiredLeft, maxLeft))}px`;
      };

      document.addEventListener('mousemove', mouseMove);
      this.cleanups.push(() => document.removeEventListener('mousemove', mouseMove));

      if (this.isIOS) {
        const openLinkInNewTab = (event: Event): void => {
          const target = event.target instanceof Element ? event.target.closest('a') : null;
          const link = target?.getAttribute('href');

          if (link) {
            window.open(link, '_blank');
            event.preventDefault();
          }
        };

        document.addEventListener('click', openLinkInNewTab);
        document.addEventListener('touchend', openLinkInNewTab);
        this.cleanups.push(() => {
          document.removeEventListener('click', openLinkInNewTab);
          document.removeEventListener('touchend', openLinkInNewTab);
        });
      }
    });
  }

  ngOnDestroy(): void {
    while (this.cleanups.length > 0) {
      this.cleanups.pop()?.();
    }
  }

  private getInteractiveMapElement(event: Event, root: HTMLElement): SVGElement | null {
    if (!(event.target instanceof Element)) {
      return null;
    }

    const element = event.target.closest('path, circle');
    return element instanceof SVGElement && root.contains(element) ? element : null;
  }
}
