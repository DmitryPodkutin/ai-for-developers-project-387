import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from './test/support'

describe('главная страница', () => {
  it('рассказывает про сервис и показывает, что доступно сейчас', () => {
    renderApp('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Calendar' })).toBeInTheDocument()
    expect(screen.getByText('Быстрая запись на звонок')).toBeInTheDocument()
    expect(screen.getByText(/Один экран, понятные слоты, быстрая бронь/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Что доступно прямо сейчас' })).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('кнопка «Записаться» ведёт на страницу записи', async () => {
    const user = userEvent.setup()
    renderApp('/')

    const cta = within(screen.getByRole('main')).getByRole('link', { name: /Записаться/ })
    expect(cta).toHaveAttribute('href', '/book')

    await user.click(cta)

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeInTheDocument()
  })
})

describe('шапка', () => {
  it('содержит логотип и ссылки навигации', () => {
    renderApp('/')

    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Calendar' })).toHaveAttribute('href', '/')
    expect(within(header).getByRole('link', { name: 'Записаться' })).toHaveAttribute('href', '/book')
    expect(within(header).getByRole('link', { name: 'Предстоящие события' })).toHaveAttribute(
      'href',
      '/events',
    )
  })

  it('подсвечивает активный пункт меню', () => {
    renderApp('/events')

    const header = screen.getByRole('banner')
    expect(within(header).getByRole('link', { name: 'Предстоящие события' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(header).getByRole('link', { name: 'Записаться' })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('на главной ни один пункт меню не подсвечен', () => {
    renderApp('/')

    const nav = within(screen.getByRole('banner')).getByRole('navigation')
    for (const link of within(nav).getAllByRole('link')) {
      expect(link).not.toHaveAttribute('aria-current')
    }
  })
})

describe('заглушка предстоящих событий', () => {
  it('/events показывает заголовок страницы', () => {
    renderApp('/events')

    expect(screen.getByRole('heading', { level: 1, name: 'Предстоящие события' })).toBeInTheDocument()
  })
})
