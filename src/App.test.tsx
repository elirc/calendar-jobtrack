import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { buildDemoData } from '@/lib/demo'
import { DEFAULT_CATEGORIES, useCalendar } from '@/store/calendar'
import { useJobs } from '@/store/jobs'
import { DEFAULT_SETTINGS, useSettings } from '@/store/settings'

function renderApp() {
  window.location.hash = ''
  return render(
    <HashRouter>
      <App />
    </HashRouter>,
  )
}

beforeEach(() => {
  useCalendar.setState({ events: [], categories: DEFAULT_CATEGORIES })
  useJobs.setState({ applications: [] })
  useSettings.setState({ ...DEFAULT_SETTINGS })
})

describe('App', () => {
  it('lands on the calendar', () => {
    renderApp()

    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(screen.getAllByText('Questboard').length).toBeGreaterThan(0)
  })

  it('applies the chosen theme to the document', () => {
    useSettings.setState({ ...DEFAULT_SETTINGS, theme: 'dark' })
    renderApp()

    expect(document.documentElement).toHaveClass('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  /* Every page is walked with a populated store, so a crash in any view — a
     chart divide-by-zero, a bad date, a missing icon — fails the build. */
  it.each([
    ['Applications', /applications/i],
    ['Stats', /applications sent/i],
    ['Progress', /where the xp came from/i],
    ['Settings', /export backup/i],
  ])('renders the %s page with real data', async (navLabel, expected) => {
    const demo = buildDemoData()
    useCalendar.setState({ events: demo.events, categories: DEFAULT_CATEGORIES })
    useJobs.setState({ applications: demo.applications })

    const user = userEvent.setup({ delay: null })
    renderApp()

    await user.click(screen.getAllByRole('link', { name: navLabel })[0])

    expect(screen.getAllByText(expected).length).toBeGreaterThan(0)
  })

  it('switches calendar views without losing the toolbar', async () => {
    const demo = buildDemoData()
    useCalendar.setState({ events: demo.events, categories: DEFAULT_CATEGORIES })

    const user = userEvent.setup({ delay: null })
    renderApp()

    for (const view of ['Week', 'Day', 'Agenda', 'Month']) {
      await user.click(screen.getByRole('tab', { name: view }))
      expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
    }
  })

  it('expands a recurring series into the month grid', () => {
    const demo = buildDemoData()
    useCalendar.setState({ events: demo.events, categories: DEFAULT_CATEGORIES })

    renderApp()

    // The demo set includes a twice-weekly standing slot.
    expect(screen.getAllByText('Job hunt power hour').length).toBeGreaterThan(1)
  })
})
