import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SolveExercisesComponent } from './solve-exercises.component';

describe('SolveExercisesComponent', () => {
  let component: SolveExercisesComponent;
  let fixture: ComponentFixture<SolveExercisesComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SolveExercisesComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SolveExercisesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
