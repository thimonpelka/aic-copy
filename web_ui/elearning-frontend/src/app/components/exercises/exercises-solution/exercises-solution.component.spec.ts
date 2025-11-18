import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExercisesSolutionComponent } from './exercises-solution.component';

describe('ExercisesSolutionComponent', () => {
  let component: ExercisesSolutionComponent;
  let fixture: ComponentFixture<ExercisesSolutionComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExercisesSolutionComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ExercisesSolutionComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
