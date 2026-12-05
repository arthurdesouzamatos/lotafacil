import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TrocarLotacao } from './trocar-lotacao';

describe('TrocarLotacao', () => {
  let component: TrocarLotacao;
  let fixture: ComponentFixture<TrocarLotacao>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TrocarLotacao],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(TrocarLotacao);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
