import { useEffect, useState } from 'react'
import { Anchor, Badge, Button, Card, Container, Loader, Stack, Text, Title } from '@mantine/core'
import { Link, useParams } from 'react-router'
import { meetingsView, meetingsCancel } from '../api'
import type { MeetingView } from '../api'
import '../api-client'

type MeetingState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'notFound' }
  | { status: 'success'; meeting: MeetingView }

const DATE_FORMAT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const TIME_FORMAT = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow',
  hour: '2-digit',
  minute: '2-digit',
})

function formatWhen(meeting: MeetingView): string {
  return `${DATE_FORMAT.format(new Date(meeting.start))}, ${TIME_FORMAT.format(
    new Date(meeting.start),
  )} – ${TIME_FORMAT.format(new Date(meeting.end))}`
}

/** Кнопка «Отменить» активна только до начала активной Встречи. */
function canCancel(meeting: MeetingView): boolean {
  return meeting.status === 'active' && new Date(meeting.start).getTime() > Date.now()
}

export function MeetingPage() {
  const { secretId = '' } = useParams()
  const [state, setState] = useState<MeetingState>({ status: 'loading' })
  const [isCancelling, setIsCancelling] = useState(false)
  const [cancelError, setCancelError] = useState<string | null>(null)

  useEffect(() => {
    const loadMeeting = async () => {
      const response = await meetingsView({ path: { secretId } })
      if (response.data) {
        setState({ status: 'success', meeting: response.data })
        return
      }
      if (response.response?.status === 404) {
        setState({ status: 'notFound' })
        return
      }
      setState({ status: 'error' })
    }
    void loadMeeting()
  }, [secretId])

  async function cancelMeeting() {
    if (state.status !== 'success') {
      return
    }
    setIsCancelling(true)
    setCancelError(null)

    const response = await meetingsCancel({ path: { secretId: state.meeting.secretId } })
    setIsCancelling(false)

    if (response.data) {
      setState({ status: 'success', meeting: response.data })
      return
    }
    if (response.response?.status === 409) {
      setCancelError('Встречу уже нельзя отменить — обновите страницу.')
      return
    }
    setCancelError('Не удалось отменить встречу. Попробуйте ещё раз.')
  }

  return (
    <Container size={600} py="xl">
      <Title order={1} mb="md">
        Ваша встреча
      </Title>
      {state.status === 'loading' && (
        <Stack align="center" py="xl">
          <Loader size="lg" />
          <Text c="dimmed">Загружаем встречу…</Text>
        </Stack>
      )}
      {state.status === 'error' && (
        <Text c="red">Не удалось загрузить встречу. Попробуйте позже.</Text>
      )}
      {state.status === 'notFound' && (
        <Text c="dimmed">
          Встреча не найдена. Проверьте ссылку — возможно, в ней опечатка.
        </Text>
      )}
      {state.status === 'success' && (
        <Card withBorder radius="md" padding="lg" shadow="sm">
          <Stack gap="xs">
            <Title order={2} size="h4">
              {state.meeting.eventTypeTitle}
            </Title>
            <Badge variant="light" color="orange" w="fit-content">
              {state.meeting.eventTypeDurationMinutes} минут
            </Badge>
            <Text size="sm">{formatWhen(state.meeting)}</Text>
            {state.meeting.status === 'cancelled' ? (
              <Text fw={500} c="red" mt="sm">
                Встреча отменена. Это время снова свободно в календаре.
              </Text>
            ) : (
              <>
                <Button
                  color="red"
                  mt="sm"
                  onClick={cancelMeeting}
                  loading={isCancelling}
                  disabled={!canCancel(state.meeting)}
                >
                  Отменить
                </Button>
                {!canCancel(state.meeting) && (
                  <Text size="sm" c="dimmed">
                    Встреча уже началась — отменить её нельзя.
                  </Text>
                )}
              </>
            )}
            {cancelError !== null && <Text c="red">{cancelError}</Text>}
            <Text size="sm" c="dimmed" mt="sm">
              Хотите записаться заново?{' '}
              <Anchor component={Link} to="/book">
                Выбрать другое время
              </Anchor>
            </Text>
          </Stack>
        </Card>
      )}
    </Container>
  )
}
