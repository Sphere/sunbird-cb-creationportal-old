import { createEnvironmentInjector, EnvironmentInjector, runInInjectionContext } from '@angular/core'
import { TestBed } from '@angular/core/testing'

import { LOADER_TIMING, LoaderService } from '@ws/author/src/lib/services/loader.service'

import { AuthRootComponent } from './root.component'

describe('AuthRootComponent', () => {
  let component: AuthRootComponent
  let domSanitizer: any
  let configSvc: any
  let loader: LoaderService
  let changeDetector: any
  let snackBar: any

  const setWidth = (width: number) => {
    Object.defineProperty(window, 'innerWidth', { value: width, configurable: true, writable: true })
  }

  beforeEach(() => {
    domSanitizer = {
      bypassSecurityTrustResourceUrl: jest.fn((url: string) => `safe:${url}`),
    }
    configSvc = {
      instanceConfig: Promise.resolve({ logos: { app: 'logo.png' } }),
    }
    loader = new LoaderService()
    changeDetector = {
      detectChanges: jest.fn(),
      detach: jest.fn(),
    }
    snackBar = {
      openFromComponent: jest.fn(),
    }
    component = TestBed.runInInjectionContext(() => new AuthRootComponent(domSanitizer, configSvc, loader, changeDetector, snackBar))
    setWidth(1400)
  })

  it('should create an instance with default state', () => {
    expect(component).toBeTruthy()
    expect(component.appIcon).toBeNull()
    expect(component.isLoading()).toBe(false)
    expect(component.dimmed()).toBe(false)
    expect(component.isWidthMessageShown).toBe(false)
  })

  describe('ngOnInit', () => {
    it('should set the appIcon from the instance config logo', async () => {
      await (component as any).initialiseAsync()
      expect(domSanitizer.bypassSecurityTrustResourceUrl).toHaveBeenCalledWith('logo.png')
      expect(component.appIcon).toBe('safe:logo.png')
    })

    it('should not set appIcon when instance config is missing', async () => {
      configSvc.instanceConfig = Promise.resolve(null)
      await (component as any).initialiseAsync()
      expect(component.appIcon).toBeNull()
      expect(domSanitizer.bypassSecurityTrustResourceUrl).not.toHaveBeenCalled()
    })

    it('should show the window-size snackbar for narrow viewports', async () => {
      setWidth(1000)
      await (component as any).initialiseAsync()
      expect(snackBar.openFromComponent).toHaveBeenCalledTimes(1)
      expect(component.isWidthMessageShown).toBe(true)
    })

    it('should not show the snackbar for wide viewports', async () => {
      setWidth(1400)
      await (component as any).initialiseAsync()
      expect(snackBar.openFromComponent).not.toHaveBeenCalled()
      expect(component.isWidthMessageShown).toBe(false)
    })

    it('should not show the snackbar again when already shown', async () => {
      component.isWidthMessageShown = true
      setWidth(1000)
      await (component as any).initialiseAsync()
      expect(snackBar.openFromComponent).not.toHaveBeenCalled()
    })
  })

  describe('onResize', () => {
    it('should show the snackbar when resized below the breakpoint', () => {
      component.onResize({ target: { innerWidth: 800 } })
      expect(snackBar.openFromComponent).toHaveBeenCalledTimes(1)
      expect(component.isWidthMessageShown).toBe(true)
    })

    it('should not show the snackbar when resized above the breakpoint', () => {
      component.onResize({ target: { innerWidth: 1400 } })
      expect(snackBar.openFromComponent).not.toHaveBeenCalled()
      expect(component.isWidthMessageShown).toBe(false)
    })

    it('should not show the snackbar twice on repeated narrow resizes', () => {
      component.onResize({ target: { innerWidth: 800 } })
      component.onResize({ target: { innerWidth: 700 } })
      expect(snackBar.openFromComponent).toHaveBeenCalledTimes(1)
    })
  })

  describe('the loading overlay', () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it('mounts the overlay (blocking clicks) as soon as a call starts, but dims the page only once the card is drawn', () => {
      loader.changeLoad.next(true)
      expect(component.isLoading()).toBe(true)
      expect(component.dimmed()).toBe(false)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay)
      expect(component.dimmed()).toBe(true)
    })

    it('never dims the page for a call that ends quickly', () => {
      loader.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.showDelay - 1)
      loader.changeLoad.next(false)
      expect(component.isLoading()).toBe(false)
      expect(component.dimmed()).toBe(false)
    })

    it('brings the page back as the card fades, and unmounts it after', () => {
      loader.changeLoad.next(true)
      jest.advanceTimersByTime(LOADER_TIMING.minVisible + LOADER_TIMING.showDelay)
      loader.changeLoad.next(false)
      expect(component.dimmed()).toBe(false)
      expect(component.isLoading()).toBe(true)
      jest.advanceTimersByTime(LOADER_TIMING.leave)
      expect(component.isLoading()).toBe(false)
    })
  })

  describe('drawing the authoring pages again when the loader turns on or off', () => {
    it('draws the view on every change of the loader, as the pages rely on', () => {
      component.ngOnInit()
      expect(changeDetector.detectChanges).not.toHaveBeenCalled()
      loader.changeLoad.next(true)
      expect(changeDetector.detectChanges).toHaveBeenCalledTimes(1)
      loader.changeLoad.next(false)
      expect(changeDetector.detectChanges).toHaveBeenCalledTimes(2)
    })

    it('draws the new state synchronously, before the caller carries on', () => {
      component.ngOnInit()
      let drawnWhileOn = false
      changeDetector.detectChanges.mockImplementation(() => (drawnWhileOn = loader.changeLoad.value))
      loader.changeLoad.next(true)
      expect(drawnWhileOn).toBe(true)
    })

    it('stops once the root is destroyed', () => {
      const injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector))
      const root = runInInjectionContext(injector, () => new AuthRootComponent(domSanitizer, configSvc, loader, changeDetector, snackBar))
      root.ngOnInit()
      injector.destroy()
      loader.changeLoad.next(true)
      expect(changeDetector.detectChanges).not.toHaveBeenCalled()
    })
  })

  describe('ngOnDestroy', () => {
    it('should detach change detection', () => {
      expect(() => component.ngOnDestroy()).not.toThrow()
      expect(changeDetector.detach).toHaveBeenCalled()
    })
  })
})
