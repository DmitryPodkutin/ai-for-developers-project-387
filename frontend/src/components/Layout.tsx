import { Box, Container, Group } from '@mantine/core'
import { Link, NavLink, Outlet } from 'react-router'
import { Logo } from './Logo'

const NAV_ITEMS = [
  { to: '/book', label: 'Записаться' },
  { to: '/events', label: 'Предстоящие события' },
  { to: '/manage', label: 'Админка' },
]

export function Layout() {
  return (
    <Box className="app">
      <Box component="header" className="app-header">
        <Container size={1024}>
          <Group justify="space-between" py="xs" gap="xs">
            <Link to="/" className="logo">
              <Logo />
              Calendar
            </Link>
            <Group component="nav" gap="xs">
              {NAV_ITEMS.map((item) => (
                <NavLink key={item.to} to={item.to} className="nav-link">
                  {item.label}
                </NavLink>
              ))}
            </Group>
          </Group>
        </Container>
      </Box>
      <Box component="main">
        <Outlet />
      </Box>
    </Box>
  )
}
