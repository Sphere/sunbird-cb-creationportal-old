import { Component, Input, OnInit } from '@angular/core'
import { HttpClient } from '@angular/common/http'
import { firstValueFrom } from 'rxjs'

import { NSQuiz } from '../../../../../../../viewer/src/lib/plugins/quiz/quiz.model'

/**
 * What a quiz / assessment row can show:
 * - loading: its question file is being read
 * - ready:   it has questions, so minutes, questions and pass mark are known
 * - empty:   no questions yet (no question file, or a file with no questions)
 * - error:   the question file could not be read
 */
export type AssessmentDetailState = 'loading' | 'ready' | 'empty' | 'error'

/**
 * Question files already read, by URL. A file's URL changes with every save, so a cached one
 * never goes stale; moving between resources in the player re-renders the contents list, and
 * without this every row downloaded its file again.
 */
const quizFileCache = new Map<string, Promise<NSQuiz.IQuiz | null>>()

@Component({
  standalone: false,
  selector: 'ws-app-assessment-detail',
  templateUrl: './assessment-detail.component.html',
  styleUrls: ['./assessment-detail.component.scss'],
})
export class AssessmentDetailComponent implements OnInit {
  @Input() forPreview = false
  @Input() resourceLink: any
  @Input() content: any

  state: AssessmentDetailState = 'loading'
  /** The question file, once read. */
  assesmentdata: NSQuiz.IQuiz | null = null

  constructor(private http: HttpClient) {}

  ngOnInit(): void {
    void this.load()
  }

  /**
   * Minutes allowed: the file's time limit, else its duration, else the resource's duration (all
   * in seconds), as a whole number of minutes; null when none is set.
   */
  get minutes(): number | null {
    const file = this.assesmentdata as (NSQuiz.IQuiz & { duration?: number }) | null
    const seconds = Number(file?.timeLimit) || Number(file?.duration) || Number(this.content?.duration) || 0
    return seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : null
  }

  get questionCount(): number {
    return this.assesmentdata?.questions?.length ?? 0
  }

  /** The pass mark set on the assessment; null when it has none (never shown as 0%). */
  get passPercentage(): number | null {
    const value = Number(this.assesmentdata?.passPercentage)
    return Number.isFinite(value) && value > 0 ? value : null
  }

  /** Reads the question file again after a failure. */
  retry(event?: Event): void {
    event?.preventDefault()
    event?.stopPropagation()
    const url = this.content?.artifactUrl
    if (url) {
      quizFileCache.delete(url)
    }
    void this.load()
  }

  async load(): Promise<void> {
    const url: string | undefined = this.content?.artifactUrl
    if (!url) {
      this.assesmentdata = null
      this.state = 'empty'
      return
    }
    this.state = 'loading'
    let request = quizFileCache.get(url)
    if (!request) {
      request = firstValueFrom(this.http.get<NSQuiz.IQuiz>(url))
      quizFileCache.set(url, request)
    }
    try {
      const quiz = await request
      this.assesmentdata = quiz ?? null
      this.state = quiz?.questions?.length ? 'ready' : 'empty'
    } catch {
      // Do not keep a failed read: the next render or Retry tries again.
      quizFileCache.delete(url)
      this.assesmentdata = null
      this.state = 'error'
    }
  }
}

/** Test seam: forget every cached question file. */
export function clearAssessmentDetailCache(): void {
  quizFileCache.clear()
}
