import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LotacoesEscolhidas } from './lotacoes-escolhidas';

describe('LotacoesEscolhidas', () => {
  let component: LotacoesEscolhidas;
  let fixture: ComponentFixture<LotacoesEscolhidas>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LotacoesEscolhidas],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(LotacoesEscolhidas);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
