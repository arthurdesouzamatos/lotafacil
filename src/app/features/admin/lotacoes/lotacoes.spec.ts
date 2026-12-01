import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Lotacoes } from './lotacoes';

describe('Lotacoes', () => {
  let component: Lotacoes;
  let fixture: ComponentFixture<Lotacoes>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Lotacoes],
    }).compileComponents();

    fixture = TestBed.createComponent(Lotacoes);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
