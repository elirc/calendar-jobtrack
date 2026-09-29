import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { JobsPage } from './JobsPage'
import { useJobs } from '@/store/jobs'
import { DEFAULT_CATEGORIES, useCalendar } from '@/store/calendar'
import { DEFAULT_SETTINGS, useSettings } from '@/store/settings'
import { makeApplication } from '@/test/factories'

beforeEach(() => {
  useJobs.setState({ applications: [] })
  useCalendar.setState({ events: [], categories: DEFAULT_CATEGORIES })
  useSettings.setState({ ...DEFAULT_SETTINGS })
})

describe('JobsPage', () => {
  it('invites the first application when there is nothing logged', () => {
    render(<JobsPage />)

    expect(screen.getByText('No applications yet')).toBeInTheDocument()
  })

  it('logs an application through the editor and shows it on the board', async () => {
    const user = userEvent.setup({ delay: null })
    render(<JobsPage />)

    await user.click(screen.getByRole('button', { name: /log an application/i }))
    await user.type(screen.getByLabelText('Company'), 'Northwind Labs')
    await user.type(screen.getByLabelText('Role'), 'Frontend Engineer')
    await user.click(screen.getByRole('button', { name: /log it/i }))

    expect(useJobs.getState().applications).toHaveLength(1)
    expect(screen.getByText('Northwind Labs')).toBeInTheDocument()
  })

  it('shows progress against the daily goal', () => {
    useSettings.setState({ ...DEFAULT_SETTINGS, dailyGoal: 4 })
    render(<JobsPage />)

    const meter = screen.getByRole('progressbar', { name: /applications sent today/i })
    expect(meter).toHaveAttribute('aria-valuemax', '4')
    expect(meter).toHaveAttribute('aria-valuenow', '0')
  })

  it('filters the board by search text', async () => {
    const user = userEvent.setup({ delay: null })
    useJobs.setState({
      applications: [
        makeApplication({ company: 'Northwind Labs' }),
        makeApplication({ company: 'Coppergate' }),
      ],
    })
    render(<JobsPage />)

    await user.type(screen.getByPlaceholderText(/search company/i), 'copper')

    expect(screen.queryByText('Northwind Labs')).not.toBeInTheDocument()
    expect(screen.getByText('Coppergate')).toBeInTheDocument()
  })

  it('reports an empty result rather than a blank board', async () => {
    const user = userEvent.setup({ delay: null })
    useJobs.setState({ applications: [makeApplication({ company: 'Northwind Labs' })] })
    render(<JobsPage />)

    await user.type(screen.getByPlaceholderText(/search company/i), 'zzzz')

    expect(screen.getByText('Nothing matches those filters')).toBeInTheDocument()
  })

  it('records a history entry when the stage is changed in the editor', async () => {
    const user = userEvent.setup({ delay: null })
    useJobs.setState({ applications: [makeApplication({ company: 'Northwind Labs' })] })
    render(<JobsPage />)

    await user.click(screen.getByText('Northwind Labs'))
    await user.selectOptions(screen.getByLabelText('Stage'), 'interview')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    const app = useJobs.getState().applications[0]
    expect(app.stage).toBe('interview')
    expect(app.history).toHaveLength(2)
    expect(app.history[1].note).toBe('Updated from editor')
  })

  it('moves an application between stages from the table', async () => {
    const user = userEvent.setup({ delay: null })
    useJobs.setState({ applications: [makeApplication({ company: 'Northwind Labs' })] })
    render(<JobsPage />)

    await user.click(screen.getByRole('tab', { name: 'Table' }))

    const table = screen.getByRole('table')
    const select = within(table).getByRole('combobox', { name: /stage for northwind labs/i })
    await user.selectOptions(select, 'screening')

    const app = useJobs.getState().applications[0]
    expect(app.stage).toBe('screening')
    expect(app.history).toHaveLength(2)
  })
})
