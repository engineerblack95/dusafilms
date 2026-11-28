import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Mail, Megaphone, Users } from 'lucide-react'

import {
  Avatar, Button, Card, CardBody, ErrorState, Input, Label, SectionHeading,
  Textarea, toast,
} from '@/components/ui'
import { sendContactMessage } from '@/api/movies'
import { useAnnouncements, useTeam } from '@/hooks/useMovies'
import { getApiErrorMessage } from '@/lib/apiErrors'

/** Public About page: active announcements, team profiles, and contact form. */
export default function AboutPage() {
  const announcements = useAnnouncements()
  const team = useTeam()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const contact = useMutation({
    mutationFn: sendContactMessage,
    onSuccess: () => {
      toast.success('Thanks — your message was sent.')
      setName('')
      setEmail('')
      setMessage('')
    },
    onError: (error) => toast.apiError(error, 'Could not send your message.'),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!name.trim() || !email.trim() || !message.trim()) {
      toast.error('Please fill in your name, email, and message.')
      return
    }
    contact.mutate({ name: name.trim(), email: email.trim(), message: message.trim() })
  }

  return (
    <div className="animate-fade-in space-y-8">
      <div>
        <SectionHeading title="About DusaFilms" />
        <p className="-mt-4 text-sm text-muted-white">
          Rwandan stories, modern streaming, and the people behind the catalog.
        </p>
      </div>

      <section aria-labelledby="announcements-heading" className="space-y-3">
        <h2 id="announcements-heading" className="flex items-center gap-2 text-lg font-semibold text-pure-white">
          <Megaphone className="h-5 w-5 text-brand-red" aria-hidden />
          Announcements
        </h2>
        {announcements.error ? (
          <ErrorState message={getApiErrorMessage(announcements.error, 'Could not load announcements.')} />
        ) : announcements.data?.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {announcements.data.map((item) => (
              <Card key={item.id}>
                <CardBody className="space-y-1">
                  <h3 className="font-semibold text-pure-white">{item.title}</h3>
                  <p className="text-sm text-muted-white">{item.message}</p>
                  <p className="text-xs text-hint-white">By {item.created_by}</p>
                </CardBody>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-white">No announcements right now.</p>
        )}
      </section>

      <section aria-labelledby="team-heading" className="space-y-3">
        <h2 id="team-heading" className="flex items-center gap-2 text-lg font-semibold text-pure-white">
          <Users className="h-5 w-5 text-brand-red" aria-hidden />
          Team
        </h2>
        {team.error ? (
          <ErrorState message={getApiErrorMessage(team.error, 'Could not load the team.')} />
        ) : team.data?.length ? (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {team.data.map((member) => (
              <Card key={member.id}>
                <CardBody className="flex gap-3">
                  <Avatar src={member.photo_url} name={member.name} size="lg" />
                  <div className="min-w-0 space-y-1">
                    <h3 className="font-semibold text-pure-white">{member.name}</h3>
                    <p className="text-xs uppercase tracking-wide text-brand-red-glow">
                      {member.display_role || member.role}
                    </p>
                    {member.bio && <p className="text-sm text-muted-white">{member.bio}</p>}
                    <div className="flex flex-wrap gap-3 text-xs text-hint-white">
                      {member.email && (
                        <a className="hover:text-pure-white" href={`mailto:${member.email}`}>
                          Email
                        </a>
                      )}
                      {member.phone && (
                        <a className="hover:text-pure-white" href={`tel:${member.phone}`}>
                          Call
                        </a>
                      )}
                      {member.linkedin && (
                        <a
                          className="hover:text-pure-white"
                          href={member.linkedin}
                          target="_blank"
                          rel="noreferrer"
                        >
                          LinkedIn
                        </a>
                      )}
                    </div>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-white">Team profiles have not been added yet.</p>
        )}
      </section>

      <section aria-labelledby="contact-heading" className="max-w-2xl space-y-3">
        <h2 id="contact-heading" className="flex items-center gap-2 text-lg font-semibold text-pure-white">
          <Mail className="h-5 w-5 text-brand-red" aria-hidden />
          Contact us
        </h2>
        <Card>
          <CardBody>
            <form className="space-y-4" onSubmit={submit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="contact-name">Name</Label>
                  <Input
                    id="contact-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label htmlFor="contact-message">Message</Label>
                <Textarea
                  id="contact-message"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  rows={5}
                  required
                />
              </div>
              <Button type="submit" disabled={contact.isPending}>
                {contact.isPending ? 'Sending…' : 'Send message'}
              </Button>
            </form>
          </CardBody>
        </Card>
      </section>
    </div>
  )
}
