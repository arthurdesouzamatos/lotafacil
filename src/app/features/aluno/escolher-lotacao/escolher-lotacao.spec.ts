import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EscolherLotacao } from './escolher-lotacao';

describe('EscolherLotacao', () => {
  let component: EscolherLotacao;
  let fixture: ComponentFixture<EscolherLotacao>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EscolherLotacao],
    }).compileComponents();

    fixture = TestBed.createComponent(EscolherLotacao);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
