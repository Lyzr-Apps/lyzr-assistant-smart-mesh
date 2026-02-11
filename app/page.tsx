'use client'

import { useState, useEffect, useRef } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments, deleteDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { Loader2, Send, X, Menu, ExternalLink, Copy, Check, ChevronDown, ChevronUp, Trash2, Upload, FileText } from 'lucide-react'

// CRITICAL: Use this EXACT RAG_ID value
const RAG_ID = '698c41eff37d9ff24037282d'
const AGENT_ID = '698c426d72a2f055e9428fbc'

// Theme colors - Heritage Premium (heritage-light)
const THEME_VARS = {
  '--background': '35 29% 95%',
  '--foreground': '30 22% 14%',
  '--card': '35 29% 92%',
  '--card-foreground': '30 22% 14%',
  '--popover': '35 29% 92%',
  '--popover-foreground': '30 22% 14%',
  '--primary': '27 61% 26%',
  '--primary-foreground': '35 29% 98%',
  '--secondary': '35 20% 88%',
  '--secondary-foreground': '30 22% 14%',
  '--muted': '35 15% 85%',
  '--muted-foreground': '30 20% 45%',
  '--accent': '43 75% 38%',
  '--accent-foreground': '35 29% 98%',
  '--destructive': '0 72% 51%',
  '--destructive-foreground': '0 0% 98%',
  '--border': '27 61% 26%',
  '--input': '35 20% 88%',
  '--ring': '27 61% 26%',
  '--radius': '0.5rem',
} as React.CSSProperties

// TypeScript interfaces
interface AgentResponse {
  response: string
  lead_captured?: boolean
  lead_data?: {
    name?: string
    email?: string
    company?: string
    use_case?: string
  }
  suggested_resources?: string[]
}

interface Message {
  id: string
  role: 'user' | 'agent'
  content: string
  timestamp: Date
  resources?: string[]
  leadData?: {
    name?: string
    email?: string
    company?: string
    use_case?: string
  }
}

interface Lead {
  id: string
  name: string
  email: string
  company: string
  use_case: string
  timestamp: Date
}

interface KBDocument {
  filename: string
  upload_date?: string
}

// Markdown renderer
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) => i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part)
}

// Helper components
function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === 'user'

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'} mb-6`}>
      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center ${isUser ? 'bg-accent text-accent-foreground' : 'bg-primary text-primary-foreground'}`}>
        {isUser ? 'U' : 'L'}
      </div>
      <div className={`flex-1 max-w-[75%] ${isUser ? 'items-end' : 'items-start'} flex flex-col`}>
        <div className={`rounded-lg px-4 py-3 ${isUser ? 'bg-accent text-accent-foreground' : 'bg-card border border-border'}`}>
          <div className="text-sm leading-relaxed">{renderMarkdown(message.content)}</div>
          {message.resources && Array.isArray(message.resources) && message.resources.length > 0 && (
            <div className="mt-3 pt-3 border-t border-border/50">
              <p className="text-xs font-medium mb-2">Suggested Resources:</p>
              <div className="space-y-1">
                {message.resources.map((resource, idx) => (
                  <a
                    key={idx}
                    href={resource}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-xs hover:underline text-primary"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span className="truncate">{resource}</span>
                  </a>
                ))}
              </div>
            </div>
          )}
          {message.leadData && (
            <div className="mt-3 pt-3 border-t border-border/50">
              <div className="flex items-center gap-2 mb-2">
                <Check className="h-4 w-4 text-accent" />
                <p className="text-xs font-semibold">Lead Captured</p>
              </div>
              <div className="space-y-1 text-xs">
                {message.leadData.name && <p><span className="font-medium">Name:</span> {message.leadData.name}</p>}
                {message.leadData.email && <p><span className="font-medium">Email:</span> {message.leadData.email}</p>}
                {message.leadData.company && <p><span className="font-medium">Company:</span> {message.leadData.company}</p>}
                {message.leadData.use_case && <p><span className="font-medium">Use Case:</span> {message.leadData.use_case}</p>}
              </div>
            </div>
          )}
        </div>
        <p className="text-xs text-muted-foreground mt-1 px-1">
          {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
        </p>
      </div>
    </div>
  )
}

function QuickActionChip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onClick}
      className="rounded-full border-border hover:bg-secondary transition-all"
    >
      {label}
    </Button>
  )
}

function LeadCard({ lead, onExpand }: { lead: Lead; onExpand: () => void }) {
  const [expanded, setExpanded] = useState(false)
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    const text = `Name: ${lead.name}\nEmail: ${lead.email}\nCompany: ${lead.company}\nUse Case: ${lead.use_case}\nTimestamp: ${lead.timestamp.toLocaleString()}`
    navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="mb-3">
      <CardHeader className="p-4 pb-2">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-sm font-serif">{lead.name}</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">{lead.company}</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-8 w-8 p-0"
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        <p className="text-xs text-muted-foreground mb-2">{lead.email}</p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(!expanded)}
          className="text-xs p-0 h-auto font-normal hover:bg-transparent"
        >
          {expanded ? <ChevronUp className="h-3 w-3 mr-1" /> : <ChevronDown className="h-3 w-3 mr-1" />}
          {expanded ? 'Hide Details' : 'Show Details'}
        </Button>
        {expanded && (
          <div className="mt-3 pt-3 border-t border-border/50">
            <p className="text-xs"><span className="font-medium">Use Case:</span></p>
            <p className="text-xs text-muted-foreground mt-1">{lead.use_case}</p>
            <p className="text-xs text-muted-foreground mt-2">
              {lead.timestamp.toLocaleString()}
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function MessageInput({ onSend, disabled }: { onSend: (message: string) => void; disabled: boolean }) {
  const [value, setValue] = useState('')

  const handleSubmit = () => {
    if (!value.trim() || disabled) return
    onSend(value)
    setValue('')
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="flex gap-2 items-end">
      <Textarea
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask about Lyzr..."
        className="min-h-[60px] max-h-[120px] resize-none bg-background border-border"
        disabled={disabled}
      />
      <Button
        onClick={handleSubmit}
        disabled={!value.trim() || disabled}
        className="h-[60px] bg-primary hover:bg-primary/90 text-primary-foreground"
      >
        {disabled ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      </Button>
    </div>
  )
}

function LeadsSidebar({ leads, isOpen, onToggle }: { leads: Lead[]; isOpen: boolean; onToggle: () => void }) {
  return (
    <div className={`transition-all duration-300 ${isOpen ? 'w-80' : 'w-0'} overflow-hidden border-l border-border bg-card`}>
      {isOpen && (
        <div className="h-full flex flex-col p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-serif font-semibold">Captured Leads</h2>
            <Button variant="ghost" size="sm" onClick={onToggle} className="h-8 w-8 p-0">
              <X className="h-4 w-4" />
            </Button>
          </div>
          <ScrollArea className="flex-1">
            {leads.length === 0 ? (
              <div className="text-center py-12">
                <p className="text-sm text-muted-foreground">No leads captured yet</p>
              </div>
            ) : (
              <div>
                {leads.map((lead) => (
                  <LeadCard key={lead.id} lead={lead} onExpand={() => {}} />
                ))}
              </div>
            )}
          </ScrollArea>
        </div>
      )}
    </div>
  )
}

function KnowledgeBaseManager({ ragId }: { ragId: string }) {
  const [documents, setDocuments] = useState<KBDocument[]>([])
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const loadDocuments = async () => {
    setLoading(true)
    try {
      const docs = await getDocuments(ragId)
      setDocuments(Array.isArray(docs) ? docs : [])
    } catch (error) {
      console.error('Failed to load documents:', error)
      setDocuments([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (expanded) {
      loadDocuments()
    }
  }, [expanded])

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    setUploading(true)
    try {
      await uploadAndTrainDocument(ragId, file)
      await loadDocuments()
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
    } catch (error) {
      console.error('Upload failed:', error)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (filename: string) => {
    try {
      await deleteDocuments(ragId, [filename])
      await loadDocuments()
    } catch (error) {
      console.error('Delete failed:', error)
    }
  }

  return (
    <Card className="mb-4">
      <CardHeader className="p-4">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-serif">Knowledge Base</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="h-8 w-8 p-0"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </div>
      </CardHeader>
      {expanded && (
        <CardContent className="p-4 pt-0">
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                ref={fileInputRef}
                type="file"
                onChange={handleUpload}
                disabled={uploading}
                className="text-xs"
                accept=".pdf,.txt,.doc,.docx"
              />
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
            </div>
            <Separator />
            {loading ? (
              <div className="text-center py-4">
                <Loader2 className="h-4 w-4 animate-spin mx-auto" />
              </div>
            ) : documents.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-4">No documents uploaded</p>
            ) : (
              <div className="space-y-2">
                {documents.map((doc, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-secondary/50 rounded">
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <FileText className="h-3 w-3 flex-shrink-0" />
                      <span className="text-xs truncate">{doc.filename}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDelete(doc.filename)}
                      className="h-6 w-6 p-0 flex-shrink-0"
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  )
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [leads, setLeads] = useState<Lead[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [isTyping, setIsTyping] = useState(false)
  const [showSampleData, setShowSampleData] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    if (showSampleData) {
      const sampleMessages: Message[] = [
        {
          id: '1',
          role: 'user',
          content: 'What is Lyzr.ai?',
          timestamp: new Date(Date.now() - 300000)
        },
        {
          id: '2',
          role: 'agent',
          content: 'Lyzr.ai is an enterprise-grade AI platform that helps businesses build and deploy AI agents quickly. We provide tools for creating custom AI solutions without extensive coding, including features for RAG (Retrieval Augmented Generation), agent orchestration, and multi-modal AI capabilities.',
          timestamp: new Date(Date.now() - 280000),
          resources: ['https://lyzr.ai/features', 'https://lyzr.ai/docs']
        },
        {
          id: '3',
          role: 'user',
          content: 'I would like to schedule a demo for my company',
          timestamp: new Date(Date.now() - 120000)
        },
        {
          id: '4',
          role: 'agent',
          content: 'Great! I\'d be happy to help you schedule a demo. I\'ve captured your information and our team will reach out shortly to schedule a time that works for you.',
          timestamp: new Date(Date.now() - 100000),
          leadData: {
            name: 'Sarah Johnson',
            email: 'sarah.johnson@techcorp.com',
            company: 'TechCorp Inc.',
            use_case: 'Looking to implement AI agents for customer support automation'
          }
        }
      ]
      setMessages(sampleMessages)
      setLeads([
        {
          id: 'lead1',
          name: 'Sarah Johnson',
          email: 'sarah.johnson@techcorp.com',
          company: 'TechCorp Inc.',
          use_case: 'Looking to implement AI agents for customer support automation',
          timestamp: new Date(Date.now() - 100000)
        }
      ])
    } else {
      setMessages([])
      setLeads([])
    }
  }, [showSampleData])

  const handleSendMessage = async (content: string) => {
    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content,
      timestamp: new Date()
    }

    setMessages(prev => [...prev, userMessage])
    setIsTyping(true)

    try {
      const result = await callAIAgent(content, AGENT_ID)

      if (result.success && result.response) {
        let agentData: AgentResponse

        try {
          if (typeof result.response === 'string') {
            agentData = JSON.parse(result.response)
          } else if (result.response?.result) {
            agentData = typeof result.response.result === 'string'
              ? JSON.parse(result.response.result)
              : result.response.result
          } else {
            agentData = result.response as AgentResponse
          }
        } catch (parseError) {
          agentData = {
            response: result.response?.message || result.response?.result || 'I received your message but had trouble parsing the response.'
          }
        }

        const agentMessage: Message = {
          id: (Date.now() + 1).toString(),
          role: 'agent',
          content: agentData.response || 'I\'m here to help! How can I assist you today?',
          timestamp: new Date(),
          resources: Array.isArray(agentData.suggested_resources) ? agentData.suggested_resources : undefined,
          leadData: agentData.lead_captured && agentData.lead_data ? agentData.lead_data : undefined
        }

        setMessages(prev => [...prev, agentMessage])

        if (agentData.lead_captured && agentData.lead_data) {
          const newLead: Lead = {
            id: Date.now().toString(),
            name: agentData.lead_data.name || 'Unknown',
            email: agentData.lead_data.email || 'Unknown',
            company: agentData.lead_data.company || 'Unknown',
            use_case: agentData.lead_data.use_case || 'Not specified',
            timestamp: new Date()
          }
          setLeads(prev => [...prev, newLead])
        }
      }
    } catch (error) {
      console.error('Agent call failed:', error)
      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: 'agent',
        content: 'I apologize, but I\'m having trouble connecting right now. Please try again in a moment.',
        timestamp: new Date()
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setIsTyping(false)
    }
  }

  const quickActions = [
    'Tell me about Lyzr product features',
    'What are your pricing plans?',
    'Show me case studies',
    'I need API documentation',
    'I want to book a demo'
  ]

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Header */}
      <header className="border-b border-border bg-card shadow-sm">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-serif font-bold text-lg">
              L
            </div>
            <div>
              <h1 className="text-xl font-serif font-semibold tracking-wide">Lyzr Sales Support</h1>
              <p className="text-xs text-muted-foreground">AI-powered assistant for prospects</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-sm text-muted-foreground">Sample Data</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowSampleData(!showSampleData)}
                className={`h-8 w-14 p-0 ${showSampleData ? 'bg-primary text-primary-foreground' : ''}`}
              >
                {showSampleData ? 'ON' : 'OFF'}
              </Button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="h-10 w-10 p-0"
            >
              <Menu className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          <ScrollArea className="flex-1 px-6 py-6">
            <div className="max-w-4xl mx-auto">
              {/* Welcome Section */}
              {messages.length === 0 && !showSampleData && (
                <div className="text-center py-12 mb-8">
                  <div className="w-20 h-20 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-serif font-bold text-3xl mx-auto mb-4">
                    L
                  </div>
                  <h2 className="text-2xl font-serif font-semibold mb-3">Welcome to Lyzr Sales Support</h2>
                  <p className="text-muted-foreground max-w-md mx-auto leading-relaxed">
                    Ask me anything about Lyzr.ai features, pricing, case studies, or schedule a demo. I'm here to help you discover how Lyzr can transform your business.
                  </p>
                </div>
              )}

              {/* Quick Actions */}
              {messages.length === 0 && (
                <div className="mb-8">
                  <p className="text-sm font-medium mb-3 text-center">Quick Actions</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    {quickActions.map((action, idx) => (
                      <QuickActionChip
                        key={idx}
                        label={action}
                        onClick={() => handleSendMessage(action)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Knowledge Base Manager */}
              {messages.length === 0 && (
                <div className="max-w-md mx-auto mb-8">
                  <KnowledgeBaseManager ragId={RAG_ID} />
                </div>
              )}

              {/* Messages */}
              <div className="space-y-4">
                {messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))}
                {isTyping && (
                  <div className="flex gap-3">
                    <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                      L
                    </div>
                    <div className="flex items-center gap-1 px-4 py-3 bg-card border border-border rounded-lg">
                      <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                      <span className="text-sm text-muted-foreground ml-2">Thinking...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>
          </ScrollArea>

          {/* Message Input */}
          <div className="border-t border-border bg-card px-6 py-4">
            <div className="max-w-4xl mx-auto">
              <MessageInput onSend={handleSendMessage} disabled={isTyping} />
            </div>
          </div>
        </div>

        {/* Leads Sidebar */}
        <LeadsSidebar leads={leads} isOpen={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />
      </div>

      {/* Agent Status */}
      <div className="border-t border-border bg-card px-6 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${isTyping ? 'bg-accent animate-pulse' : 'bg-primary'}`} />
            <span className="text-xs text-muted-foreground">
              Lyzr Sales Support Agent {isTyping ? '(active)' : '(ready)'}
            </span>
          </div>
          <div className="text-xs text-muted-foreground">
            Knowledge Base: {RAG_ID.slice(0, 8)}...
          </div>
        </div>
      </div>
    </div>
  )
}
