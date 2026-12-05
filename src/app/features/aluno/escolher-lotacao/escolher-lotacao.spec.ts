import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EscolherLotacao } from './escolher-lotacao';

describe('EscolherLotacao', () => {
  let component: EscolherLotacao;
  let fixture: ComponentFixture<EscolherLotacao>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EscolherLotacao],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(EscolherLotacao);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
