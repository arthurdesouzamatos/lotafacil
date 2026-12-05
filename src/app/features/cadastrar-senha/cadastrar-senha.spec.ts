import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CadastrarSenha } from './cadastrar-senha';

describe('CadastrarSenha', () => {
  let component: CadastrarSenha;
  let fixture: ComponentFixture<CadastrarSenha>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CadastrarSenha],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(CadastrarSenha);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
