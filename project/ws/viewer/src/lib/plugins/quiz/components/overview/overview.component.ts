import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'

import { NSQuiz } from '../../quiz.model'

@Component({
  standalone: false,
  selector: 'viewer-overview',
  templateUrl: './overview.component.html',
  styleUrls: ['./overview.component.scss'],
})
export class OverviewComponent implements OnInit {
  @Input() learningObjective = ''
  @Input() complexityLevel = ''
  @Input() duration = 0
  @Input() timeLimit = 0
  @Input() noOfQuestions = 0
  /** true for an assessment, false for a quiz -- drives the wording on this screen. */
  @Input() isAssessment = false
  /** The pass mark from the question file; shown only when it is set. */
  @Input() passPercentage: number | null | undefined = null

  get passMark(): number | null {
    const value = Number(this.passPercentage)
    return Number.isFinite(value) && value > 0 ? value : null
  }

  get startLabel(): string {
    return this.isAssessment ? 'Start Assessment' : 'Start Quiz'
  }
  @Output() userSelection = new EventEmitter<NSQuiz.TUserSelectionType>()

  constructor() {}

  ngOnInit() {}

  overviewed(event: NSQuiz.TUserSelectionType) {
    this.userSelection.emit(event)
  }
}
