import { useEffect, useState } from 'react'
import {
  Badge,
  Button,
  Card,
  Container,
  Group,
  Modal,
  NumberInput,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
  Title,
} from '@mantine/core'
import { eventTypesCreate, eventTypesDelete, eventTypesList, eventTypesUpdate } from '../api'
import type { EventType } from '../api'
import '../api-client'

type EventTypesState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'success'; eventTypes: EventType[] }

interface FormState {
  title: string
  description: string
  durationMinutes: number | string
}

const EMPTY_FORM: FormState = { title: '', description: '', durationMinutes: '' }

interface EditorState {
  opened: boolean
  editingId: string | null
  form: FormState
  errorMessage: string | null
}

const EDITOR_CLOSED: EditorState = {
  opened: false,
  editingId: null,
  form: EMPTY_FORM,
  errorMessage: null,
}

export function ManagePage() {
  const [state, setState] = useState<EventTypesState>({ status: 'loading' })
  const [editor, setEditor] = useState<EditorState>(EDITOR_CLOSED)

  useEffect(() => {
    void loadEventTypes()
  }, [])

  async function loadEventTypes() {
    const response = await eventTypesList()
    if (response.error) {
      setState({ status: 'error' })
      return
    }
    setState({ status: 'success', eventTypes: response.data ?? [] })
  }

  function openCreate() {
    setEditor({ ...EDITOR_CLOSED, opened: true })
  }

  function openEdit(eventType: EventType) {
    setEditor({
      opened: true,
      editingId: eventType.id,
      form: {
        title: eventType.title,
        description: eventType.description,
        durationMinutes: eventType.durationMinutes,
      },
      errorMessage: null,
    })
  }

  async function saveForm() {
    const { editingId, form } = editor
    const body = {
      title: form.title,
      description: form.description,
      durationMinutes: Number(form.durationMinutes),
    }
    const response =
      editingId === null
        ? await eventTypesCreate({ body })
        : await eventTypesUpdate({ path: { id: editingId }, body })

    if (response.error) {
      const message =
        typeof response.error === 'object' && 'message' in response.error
          ? String(response.error.message)
          : 'Не удалось сохранить тип встречи. Попробуйте позже.'
      setEditor((current) => ({ ...current, errorMessage: message }))
      return
    }

    setEditor(EDITOR_CLOSED)
    await loadEventTypes()
  }

  async function removeEventType(eventType: EventType) {
    const response = await eventTypesDelete({ path: { id: eventType.id } })
    if (response.error) {
      setState({ status: 'error' })
      return
    }
    await loadEventTypes()
  }

  return (
    <Container size={1024} py="xl">
      <Group justify="space-between" mb="md">
        <Title order={1}>Типы встреч</Title>
        <Button onClick={openCreate}>Добавить тип встречи</Button>
      </Group>
      {state.status === 'loading' && <Text c="dimmed">Загружаем типы встреч…</Text>}
      {state.status === 'error' && (
        <Text c="red">Не удалось загрузить типы встреч. Попробуйте позже.</Text>
      )}
      {state.status === 'success' && (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {state.eventTypes.map((eventType) => (
            <Card key={eventType.id} component="article" withBorder radius="md" padding="lg" shadow="sm">
              <Stack gap="xs">
                <Title order={2} size="h4">
                  {eventType.title}
                </Title>
                <Badge variant="light" color="orange" w="fit-content">
                  {eventType.durationMinutes} минут
                </Badge>
                <Text size="sm" c="dimmed">
                  {eventType.description}
                </Text>
                <Group gap="xs">
                  <Button variant="light" size="xs" onClick={() => openEdit(eventType)}>
                    Изменить
                  </Button>
                  <Button
                    variant="light"
                    color="red"
                    size="xs"
                    onClick={() => void removeEventType(eventType)}
                  >
                    Удалить
                  </Button>
                </Group>
              </Stack>
            </Card>
          ))}
        </SimpleGrid>
      )}
      <Modal
        opened={editor.opened}
        onClose={() => setEditor(EDITOR_CLOSED)}
        title={editor.editingId === null ? 'Новый тип встречи' : 'Изменить тип встречи'}
        transitionProps={{ duration: 0 }}
      >
        <Stack gap="sm">
          <TextInput
            label="Название"
            value={editor.form.title}
            onChange={(event) => {
              const title = event.target.value
              setEditor((current) => ({ ...current, form: { ...current.form, title } }))
            }}
          />
          <Textarea
            label="Описание"
            value={editor.form.description}
            onChange={(event) => {
              const description = event.target.value
              setEditor((current) => ({
                ...current,
                form: { ...current.form, description },
              }))
            }}
          />
          <NumberInput
            label="Длительность (мин)"
            min={1}
            value={editor.form.durationMinutes}
            onChange={(value) =>
              setEditor((current) => ({
                ...current,
                form: { ...current.form, durationMinutes: value },
              }))
            }
          />
          {editor.errorMessage !== null && <Text c="red">{editor.errorMessage}</Text>}
          <Group justify="flex-end">
            <Button variant="subtle" onClick={() => setEditor(EDITOR_CLOSED)}>
              Отмена
            </Button>
            <Button onClick={() => void saveForm()}>Сохранить</Button>
          </Group>
        </Stack>
      </Modal>
    </Container>
  )
}
